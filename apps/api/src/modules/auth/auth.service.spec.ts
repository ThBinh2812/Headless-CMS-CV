import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Types } from 'mongoose';
import { EncryptionService } from '../../common/encryption.service';
import { AuthService } from './auth.service';

describe('AuthService — Refresh Token Rotation & Reuse Detection', () => {
  const userId = new Types.ObjectId();
  const mockUser: any = {
    _id: userId,
    email: 'dev@example.com',
    fullName: 'Dev User',
    avatarUrl: '',
    isGuest: false,
    githubIntegration: { username: '', encryptedPat: '', iv: '', authTag: '' },
    save: jest.fn(async function (this: any) {
      return this;
    }),
  };

  let storedTokens: any[] = [];
  let authService: AuthService;
  let jwtService: JwtService;
  let encryption: EncryptionService;

  beforeEach(() => {
    storedTokens = [];
    const config = new ConfigService({
      JWT_ACCESS_SECRET: 'test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
      JWT_ACCESS_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '7d',
      ENCRYPTION_KEY: 'test-encryption-key-32bytes',
    });
    jwtService = new JwtService();
    encryption = new EncryptionService(config);

    const mockUserModel: any = {
      findOne: jest.fn(async ({ email }) => (email === mockUser.email ? mockUser : null)),
      findById: jest.fn(async (id) => (String(id) === userId.toString() ? mockUser : null)),
      create: jest.fn(async (data) => ({ ...mockUser, ...data })),
    };

    const mockRefreshTokenModel: any = {
      create: jest.fn(async (doc) => {
        const record = {
          ...doc,
          save: jest.fn(async function (this: any) {
            return this;
          }),
        };
        storedTokens.push(record);
        return record;
      }),
      findOne: jest.fn(async ({ tokenHash }) => storedTokens.find((t) => t.tokenHash === tokenHash) || null),
      updateMany: jest.fn(async (filter, update) => {
        for (const t of storedTokens) {
          if (t.familyId === filter.familyId && t.revokedAt === null) {
            t.revokedAt = update.$set.revokedAt;
          }
        }
      }),
      updateOne: jest.fn(async () => ({})),
    };

    authService = new AuthService(
      mockUserModel,
      mockRefreshTokenModel,
      jwtService,
      config,
      encryption,
    );
  });

  it('rotates refresh token and revokes entire family on reuse attack', async () => {
    const reg = await authService.register(
      { email: 'new@example.com', password: 'password123', fullName: 'Tester' },
      { ip: '127.0.0.1', userAgent: 'jest' },
    );

    expect(storedTokens).toHaveLength(1);
    const firstRefresh = reg.refreshToken;

    // 1. Valid refresh -> rotates to token #2 and revokes token #1
    const rotated = await authService.refresh(firstRefresh, { ip: '127.0.0.1' });
    expect(rotated.refreshToken).not.toEqual(firstRefresh);
    expect(storedTokens).toHaveLength(2);
    expect(storedTokens[0].revokedAt).not.toBeNull();
    expect(storedTokens[1].revokedAt).toBeNull();

    // 2. Reuse attack with revoked token #1 -> throws & revokes active token #2 in same family!
    await expect(authService.refresh(firstRefresh, { ip: '10.0.0.9' })).rejects.toThrow(
      UnauthorizedException,
    );
    expect(storedTokens[1].revokedAt).not.toBeNull();
  });

  it('creates an isolated guest session and upgrades it to a permanent account', async () => {
    const guest = await authService.loginAsGuest({ ip: '127.0.0.1', userAgent: 'jest' });
    expect(guest.user.isGuest).toBe(true);
    expect(guest.user.email).toMatch(/@guest\.moducv\.local$/);
    expect(guest.accessToken).toBeTruthy();

    mockUser.isGuest = true;
    const upgraded = await authService.upgradeGuestAccount(
      userId.toString(),
      { email: 'upgraded@example.com', password: 'password123', fullName: 'Real User' },
      { ip: '127.0.0.1' },
    );
    expect(upgraded.user.isGuest).toBe(false);
    expect(upgraded.user.email).toBe('upgraded@example.com');
    expect(upgraded.user.fullName).toBe('Real User');
  });
});
