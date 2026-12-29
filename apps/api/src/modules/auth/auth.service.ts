import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Model, Types } from 'mongoose';
import { EncryptionService } from '../../common/encryption.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { LoginDto, RegisterDto, UpdateGithubSettingsDto } from './dto/auth.dto';
import { RefreshToken, RefreshTokenDocument } from './schemas/refresh-token.schema';

export interface AuthSessionMeta {
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshTokenDocument>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly encryption: EncryptionService,
  ) {}

  private parseDurationMs(expr: string, fallbackMs: number): number {
    const m = /^(\d+)([smhd])$/.exec(expr.trim());
    if (!m) return fallbackMs;
    const val = Number(m[1]);
    const unit = m[2];
    const mult: Record<string, number> = {
      s: 1000,
      m: 60_000,
      h: 3_600_000,
      d: 86_400_000,
    };
    return val * mult[unit];
  }

  private sanitizeUser(user: UserDocument) {
    return {
      id: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl || '',
      isGuest: Boolean(user.isGuest),
      githubUsername: user.githubIntegration?.username || '',
      hasGithubPat: Boolean(user.githubIntegration?.encryptedPat),
    };
  }

  private async issueTokenPair(
    user: UserDocument,
    familyId: string,
    meta: AuthSessionMeta,
  ) {
    const accessSecret = this.config.get<string>('JWT_ACCESS_SECRET') || 'dev-access-secret';
    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET') || 'dev-refresh-secret';
    const accessExpiresIn = this.config.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m';
    const refreshExpiresIn = this.config.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d';

    const jti = crypto.randomUUID();
    const accessToken = await this.jwtService.signAsync(
      { sub: user._id.toString(), email: user.email, type: 'access' },
      { secret: accessSecret, expiresIn: accessExpiresIn as any },
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: user._id.toString(), email: user.email, familyId, jti, type: 'refresh' },
      { secret: refreshSecret, expiresIn: refreshExpiresIn as any },
    );

    const tokenHash = this.encryption.sha256(refreshToken);
    const expiresAt = new Date(
      Date.now() + this.parseDurationMs(refreshExpiresIn, 7 * 86_400_000),
    );

    await this.refreshTokenModel.create({
      userId: user._id,
      tokenHash,
      familyId,
      userAgent: meta.userAgent || '',
      ip: meta.ip || '',
      expiresAt,
      revokedAt: null,
      replacedByTokenHash: null,
    });

    return { accessToken, refreshToken, tokenHash, expiresAt };
  }

  async register(dto: RegisterDto, meta: AuthSessionMeta) {
    const existing = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (existing) {
      throw new ConflictException('Email đã được đăng ký');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.userModel.create({
      email: dto.email.toLowerCase(),
      passwordHash,
      fullName: dto.fullName.trim(),
    });

    const familyId = crypto.randomUUID();
    const tokens = await this.issueTokenPair(user, familyId, meta);
    return {
      user: this.sanitizeUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async login(dto: LoginDto, meta: AuthSessionMeta) {
    const user = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    const familyId = crypto.randomUUID();
    const tokens = await this.issueTokenPair(user, familyId, meta);
    return {
      user: this.sanitizeUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * Creates an isolated ephemeral guest account with real JWT tokens so visitors
   * can immediately experience Editor, AI Agent, and A4 PDF export without registering.
   */
  async loginAsGuest(meta: AuthSessionMeta) {
    const guestId = crypto.randomBytes(5).toString('hex');
    const guestEmail = `guest_${guestId}@guest.moducv.local`;
    const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);

    const user = await this.userModel.create({
      email: guestEmail,
      passwordHash: randomPasswordHash,
      fullName: 'Khách dùng thử',
      isGuest: true,
    });

    const familyId = crypto.randomUUID();
    const tokens = await this.issueTokenPair(user, familyId, meta);
    return {
      user: this.sanitizeUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * Upgrades an active guest account into a permanent user account while preserving
   * 100% of their created CVs and Master Profile data.
   */
  async upgradeGuestAccount(userId: string, dto: RegisterDto, meta: AuthSessionMeta) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Người dùng không tồn tại');
    }
    if (!user.isGuest) {
      throw new BadRequestException('Tài khoản này đã là tài khoản chính thức');
    }

    const normalizedEmail = dto.email.toLowerCase().trim();
    const existing = await this.userModel.findOne({ email: normalizedEmail });
    if (existing && existing._id.toString() !== user._id.toString()) {
      throw new ConflictException('Email đã được đăng ký');
    }

    user.email = normalizedEmail;
    user.fullName = dto.fullName.trim();
    user.passwordHash = await bcrypt.hash(dto.password, 12);
    user.isGuest = false;
    await user.save();

    const familyId = crypto.randomUUID();
    const tokens = await this.issueTokenPair(user, familyId, meta);
    return {
      user: this.sanitizeUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * Implements Refresh Token Rotation with Reuse Detection:
   * - Valid active token -> revoke old, create rotated child token in same familyId.
   * - Already revoked token -> suspected token theft -> revoke entire familyId.
   */
  async refresh(rawRefreshToken: string, meta: AuthSessionMeta) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Thiếu refresh token');
    }

    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET') || 'dev-refresh-secret';
    let payload: { sub: string; familyId: string; type?: string };
    try {
      payload = await this.jwtService.verifyAsync(rawRefreshToken, { secret: refreshSecret });
    } catch {
      throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn');
    }

    if (payload.type !== 'refresh' || !payload.sub || !payload.familyId) {
      throw new UnauthorizedException('Loại token không hợp lệ');
    }

    const tokenHash = this.encryption.sha256(rawRefreshToken);
    const stored = await this.refreshTokenModel.findOne({ tokenHash });

    if (!stored) {
      // Unknown token with valid signature -> revoke entire family as precaution
      await this.refreshTokenModel.updateMany(
        { familyId: payload.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      throw new UnauthorizedException('Phiên đăng nhập không tồn tại hoặc đã bị thu hồi');
    }

    if (stored.revokedAt) {
      // Token reuse detected! Revoke entire family immediately
      await this.refreshTokenModel.updateMany(
        { familyId: stored.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      throw new UnauthorizedException('Phát hiện tái sử dụng refresh token — toàn bộ phiên đã bị thu hồi');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token đã hết hạn');
    }

    const user = await this.userModel.findById(stored.userId);
    if (!user) {
      throw new UnauthorizedException('Người dùng không tồn tại');
    }

    const nextTokens = await this.issueTokenPair(user, stored.familyId, meta);
    stored.revokedAt = new Date();
    stored.replacedByTokenHash = nextTokens.tokenHash;
    await stored.save();

    return {
      user: this.sanitizeUser(user),
      accessToken: nextTokens.accessToken,
      refreshToken: nextTokens.refreshToken,
    };
  }

  async logout(rawRefreshToken?: string) {
    if (!rawRefreshToken) return { ok: true };
    const tokenHash = this.encryption.sha256(rawRefreshToken);
    await this.refreshTokenModel.updateOne(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    return { ok: true };
  }

  async logoutAll(userId: string) {
    await this.refreshTokenModel.updateMany(
      { userId: new Types.ObjectId(userId), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    return { ok: true };
  }

  async getMe(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new UnauthorizedException('Người dùng không tồn tại');
    return this.sanitizeUser(user);
  }

  async getActiveSessions(userId: string) {
    const sessions = await this.refreshTokenModel
      .find({
        userId: new Types.ObjectId(userId),
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      })
      .sort({ createdAt: -1 })
      .lean();

    return sessions.map((s: any) => ({
      id: s._id.toString(),
      familyId: s.familyId,
      userAgent: s.userAgent,
      ip: s.ip,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
    }));
  }

  async updateGithubSettings(userId: string, dto: UpdateGithubSettingsDto) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new UnauthorizedException('Người dùng không tồn tại');

    if (dto.username !== undefined) {
      user.githubIntegration.username = dto.username.trim();
    }
    if (dto.personalAccessToken !== undefined) {
      if (!dto.personalAccessToken.trim()) {
        user.githubIntegration.encryptedPat = '';
        user.githubIntegration.iv = '';
        user.githubIntegration.authTag = '';
      } else {
        const enc = this.encryption.encrypt(dto.personalAccessToken.trim());
        user.githubIntegration.encryptedPat = enc.ciphertext;
        user.githubIntegration.iv = enc.iv;
        user.githubIntegration.authTag = enc.authTag;
      }
    }
    await user.save();
    return this.sanitizeUser(user);
  }

  async getDecryptedGithubPat(userId: string): Promise<{ username: string; pat?: string }> {
    const user = await this.userModel.findById(userId);
    if (!user) return { username: '' };
    const gh = user.githubIntegration;
    if (gh?.encryptedPat && gh.iv && gh.authTag) {
      try {
        const pat = this.encryption.decrypt({
          ciphertext: gh.encryptedPat,
          iv: gh.iv,
          authTag: gh.authTag,
        });
        return { username: gh.username || '', pat };
      } catch {
        return { username: gh.username || '' };
      }
    }
    return { username: gh?.username || '' };
  }
}
