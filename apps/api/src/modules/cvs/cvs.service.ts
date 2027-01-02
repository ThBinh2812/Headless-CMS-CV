import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import {
  applyPatchOperations,
  BUILT_IN_TEMPLATES,
  CvDocumentState,
  PatchOperation,
  PatchOperationSchema,
  sanitizeDataStoreForPublic,
} from '@cv-cms/shared';
import * as crypto from 'crypto';
import { Model, Types } from 'mongoose';
import { z } from 'zod';
import { ProfilesService } from '../profiles/profiles.service';
import { CvDoc, CvDocumentEntity } from './schemas/cv-document.schema';
import { CvVersionDoc, CvVersionEntity } from './schemas/cv-version.schema';

@Injectable()
export class CvsService {
  constructor(
    @InjectModel(CvDocumentEntity.name)
    private readonly cvModel: Model<CvDoc>,
    @InjectModel(CvVersionEntity.name)
    private readonly versionModel: Model<CvVersionDoc>,
    private readonly profilesService: ProfilesService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  private slugify(input: string): string {
    const base = input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')
      .slice(0, 48);
    const suffix = crypto.randomBytes(3).toString('hex');
    return `${base || 'cv'}-${suffix}`;
  }

  async listMine(userId: string) {
    return this.cvModel
      .find({ ownerId: new Types.ObjectId(userId) })
      .select('title slug visibility templateSlug targetJob version shareToken createdAt updatedAt')
      .sort({ updatedAt: -1 })
      .lean();
  }

  async create(
    userId: string,
    payload: {
      title?: string;
      templateSlug?: string;
      hydrateFromProfile?: boolean;
      dataStoreOverride?: Record<string, any>;
      targetJob?: Record<string, any>;
    },
  ) {
    const template =
      BUILT_IN_TEMPLATES.find((t) => t.slug === (payload.templateSlug || 'modern-sidebar')) ||
      BUILT_IN_TEMPLATES[0];

    const title = payload.title?.trim() || `${template.name} ${new Date().getFullYear()}`;
    let dataStore: Record<string, any> = JSON.parse(JSON.stringify(template.document.dataStore));

    if (payload.hydrateFromProfile !== false) {
      const profile = await this.profilesService.getOrCreate(userId);
      const fromProfile = this.profilesService.toCvDataStore(profile);
      const sampleCollections: string[] = [];

      // Merge basics if user has filled profile info
      if (fromProfile.basics?.fullName) {
        dataStore.basics = { ...dataStore.basics, ...fromProfile.basics };
      }

      // Merge each list independently: real Master Profile entries win; empty ones keep template samples & get flagged
      for (const colKey of ['experiences', 'projects', 'educations'] as const) {
        if (Array.isArray(fromProfile[colKey]) && fromProfile[colKey].length > 0) {
          dataStore[colKey] = fromProfile[colKey];
        } else if (Array.isArray(dataStore[colKey]) && dataStore[colKey].length > 0) {
          sampleCollections.push(colKey);
        }
      }

      if (Array.isArray(fromProfile.skills) && fromProfile.skills.length > 0) {
        dataStore.skills = fromProfile.skills;
      }
      if (Array.isArray(fromProfile.languages) && fromProfile.languages.length > 0) {
        dataStore.languages = fromProfile.languages;
      }

      dataStore._sampleCollections = sampleCollections;
    }

    if (payload.dataStoreOverride) {
      dataStore = { ...dataStore, ...payload.dataStoreOverride };
    }

    const doc = await this.cvModel.create({
      ownerId: new Types.ObjectId(userId),
      title,
      slug: this.slugify(title),
      visibility: 'private',
      hideSensitiveOnPublic: true,
      shareToken: crypto.randomBytes(8).toString('hex'),
      templateSlug: template.slug,
      targetJob: payload.targetJob || null,
      theme: JSON.parse(JSON.stringify(template.document.theme)),
      dataStore,
      pages: JSON.parse(JSON.stringify(template.document.pages)),
      nodes: JSON.parse(JSON.stringify(template.document.nodes)),
      version: 1,
    });

    await this.createVersionSnapshot(doc, 'Khởi tạo CV');
    return doc;
  }

  async getByIdForOwner(userId: string, cvId: string): Promise<CvDoc> {
    if (!Types.ObjectId.isValid(cvId)) {
      throw new BadRequestException('CV ID không hợp lệ');
    }
    const doc = await this.cvModel.findById(cvId);
    if (!doc) throw new NotFoundException('Không tìm thấy CV');
    if (doc.ownerId.toString() !== userId) {
      throw new ForbiddenException('Bạn không có quyền truy cập CV này');
    }
    return doc;
  }

  async update(userId: string, cvId: string, body: Partial<CvDocumentState> & { commitMessage?: string }) {
    const doc = await this.getByIdForOwner(userId, cvId);
    if (body.title !== undefined) doc.title = body.title;
    if (body.visibility !== undefined) doc.visibility = body.visibility;
    if (body.hideSensitiveOnPublic !== undefined) {
      doc.hideSensitiveOnPublic = body.hideSensitiveOnPublic;
    }
    if (body.targetJob !== undefined) {
      doc.targetJob = body.targetJob as any;
      doc.markModified('targetJob');
    }
    if (body.theme !== undefined) {
      doc.theme = body.theme as any;
      doc.markModified('theme');
    }
    if (body.dataStore !== undefined) {
      doc.dataStore = body.dataStore;
      doc.markModified('dataStore');
    }
    if (body.pages !== undefined) {
      doc.pages = body.pages as any;
      doc.markModified('pages');
    }
    if (body.nodes !== undefined) {
      doc.nodes = body.nodes as any;
      doc.markModified('nodes');
    }

    const cleanCommit = body.commitMessage?.trim();
    if (cleanCommit) {
      doc.version = await this.nextSnapshotVersion(doc._id);
    }
    await doc.save();

    if (cleanCommit) {
      await this.createVersionSnapshot(doc, cleanCommit);
    }
    return doc;
  }

  async applyPatches(
    userId: string,
    cvId: string,
    rawOps: unknown[],
    commitMessage?: string,
  ) {
    const parsedOps: PatchOperation[] = z.array(PatchOperationSchema).parse(rawOps);
    const doc = await this.getByIdForOwner(userId, cvId);

    const state: CvDocumentState = {
      title: doc.title,
      slug: doc.slug,
      visibility: doc.visibility,
      hideSensitiveOnPublic: doc.hideSensitiveOnPublic,
      templateSlug: doc.templateSlug,
      targetJob: (doc.targetJob as any) || undefined,
      theme: doc.theme as any,
      dataStore: doc.dataStore,
      pages: doc.pages as any,
      nodes: doc.nodes as any,
    };

    const next = applyPatchOperations(state, parsedOps);
    doc.theme = next.theme as any;
    doc.dataStore = next.dataStore;
    doc.pages = next.pages as any;
    doc.nodes = next.nodes as any;
    if (next.targetJob) {
      doc.targetJob = next.targetJob as any;
      doc.markModified('targetJob');
    }

    const cleanCommit = commitMessage?.trim();
    if (cleanCommit) {
      doc.version = await this.nextSnapshotVersion(doc._id);
    }
    doc.markModified('theme');
    doc.markModified('dataStore');
    doc.markModified('pages');
    doc.markModified('nodes');
    await doc.save();

    if (cleanCommit) {
      await this.createVersionSnapshot(doc, cleanCommit);
    }
    return doc;
  }

  async duplicate(userId: string, cvId: string) {
    const source = await this.getByIdForOwner(userId, cvId);
    const copyTitle = `${source.title} (Copy)`;
    const cloned = await this.cvModel.create({
      ownerId: source.ownerId,
      title: copyTitle,
      slug: this.slugify(copyTitle),
      visibility: 'private',
      hideSensitiveOnPublic: source.hideSensitiveOnPublic,
      shareToken: crypto.randomBytes(8).toString('hex'),
      templateSlug: source.templateSlug,
      targetJob: source.targetJob ? JSON.parse(JSON.stringify(source.targetJob)) : null,
      theme: JSON.parse(JSON.stringify(source.theme)),
      dataStore: JSON.parse(JSON.stringify(source.dataStore)),
      pages: JSON.parse(JSON.stringify(source.pages)),
      nodes: JSON.parse(JSON.stringify(source.nodes)),
      version: 1,
    });
    await this.createVersionSnapshot(cloned, `Nhân bản từ "${source.title}"`);
    return cloned;
  }

  async remove(userId: string, cvId: string) {
    const doc = await this.getByIdForOwner(userId, cvId);
    await this.versionModel.deleteMany({ cvId: doc._id });
    await this.cvModel.deleteOne({ _id: doc._id });
    return { deleted: true, id: cvId };
  }

  private async nextSnapshotVersion(cvId: Types.ObjectId): Promise<number> {
    const latest = await this.versionModel
      .findOne({ cvId })
      .sort({ versionNumber: -1 })
      .select('versionNumber')
      .lean();
    return (latest?.versionNumber ?? 0) + 1;
  }

  async createVersionSnapshot(doc: CvDoc, commitMessage: string) {
    return this.versionModel.create({
      cvId: doc._id,
      ownerId: doc.ownerId,
      versionNumber: doc.version,
      commitMessage,
      snapshot: {
        theme: JSON.parse(JSON.stringify(doc.theme)),
        dataStore: JSON.parse(JSON.stringify(doc.dataStore)),
        pages: JSON.parse(JSON.stringify(doc.pages)),
        nodes: JSON.parse(JSON.stringify(doc.nodes)),
      },
    });
  }

  async listVersions(userId: string, cvId: string) {
    const doc = await this.getByIdForOwner(userId, cvId);
    return this.versionModel
      .find({ cvId: doc._id })
      .select('versionNumber commitMessage createdAt')
      .sort({ versionNumber: -1, createdAt: -1 })
      .limit(30)
      .lean();
  }

  async restoreVersion(userId: string, cvId: string, versionId: string) {
    const doc = await this.getByIdForOwner(userId, cvId);
    const ver = await this.versionModel.findOne({ _id: versionId, cvId: doc._id });
    if (!ver) throw new NotFoundException('Không tìm thấy phiên bản này');

    doc.theme = ver.snapshot.theme;
    doc.dataStore = ver.snapshot.dataStore;
    doc.pages = ver.snapshot.pages;
    doc.nodes = ver.snapshot.nodes;
    doc.version = await this.nextSnapshotVersion(doc._id);
    doc.markModified('theme');
    doc.markModified('dataStore');
    doc.markModified('pages');
    doc.markModified('nodes');
    await doc.save();

    await this.createVersionSnapshot(doc, `Khôi phục từ v${ver.versionNumber}`);
    return doc;
  }

  async getPublicCv(slugOrToken: string) {
    const doc = await this.cvModel
      .findOne({
        $or: [
          { slug: slugOrToken.toLowerCase(), visibility: 'public' },
          { shareToken: slugOrToken, visibility: { $in: ['public', 'unlisted'] } },
        ],
      })
      .lean();

    if (!doc) {
      throw new NotFoundException('CV không tồn tại hoặc đang ở chế độ riêng tư');
    }

    const safeDataStore = doc.hideSensitiveOnPublic
      ? sanitizeDataStoreForPublic(doc.dataStore)
      : doc.dataStore;

    return {
      id: doc._id.toString(),
      title: doc.title,
      slug: doc.slug,
      visibility: doc.visibility,
      hideSensitiveOnPublic: doc.hideSensitiveOnPublic,
      theme: doc.theme,
      dataStore: safeDataStore,
      pages: doc.pages,
      nodes: doc.nodes,
      version: doc.version,
      updatedAt: (doc as any).updatedAt,
    };
  }

  async signRenderToken(cvId: string, userId: string): Promise<string> {
    const secret = this.config.get<string>('JWT_RENDER_SECRET') || 'dev-render-secret';
    return this.jwtService.signAsync(
      { cvId, sub: userId, type: 'pdf_render' },
      { secret, expiresIn: '60s' },
    );
  }

  async getRenderPayload(cvId: string, renderToken: string) {
    const secret = this.config.get<string>('JWT_RENDER_SECRET') || 'dev-render-secret';
    let payload: { cvId: string; sub: string; type: string };
    try {
      payload = await this.jwtService.verifyAsync(renderToken, { secret });
    } catch {
      throw new UnauthorizedException('Render token không hợp lệ hoặc đã hết hạn');
    }
    if (payload.type !== 'pdf_render' || payload.cvId !== cvId) {
      throw new UnauthorizedException('Render token không khớp CV');
    }
    const doc = await this.cvModel.findById(cvId).lean();
    if (!doc) throw new NotFoundException('Không tìm thấy CV');
    return doc;
  }
}
