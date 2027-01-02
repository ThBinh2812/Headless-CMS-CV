import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { MasterProfileData, MasterProfileSchema as ZodProfileSchema } from '@cv-cms/shared';
import * as crypto from 'crypto';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { MasterProfile, MasterProfileDocument } from './schemas/master-profile.schema';

@Injectable()
export class ProfilesService {
  constructor(
    @InjectModel(MasterProfile.name)
    private readonly profileModel: Model<MasterProfileDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  private normalizeSource(raw?: string): 'manual' | 'github' | 'import' {
    if (raw === 'github' || raw === 'github_web' || raw === 'github_mcp') return 'github';
    if (raw === 'import') return 'import';
    return 'manual';
  }

  async getOrCreate(userId: string): Promise<MasterProfileDocument> {
    const objectId = new Types.ObjectId(userId);
    let profile = await this.profileModel.findOne({ userId: objectId });
    if (profile) {
      // Transparently normalize legacy entry sources if present in existing MongoDB docs
      let migrated = false;
      for (const col of profile.collections || []) {
        for (const entry of col.entries || []) {
          const nextSource = this.normalizeSource((entry as any).source);
          if ((entry as any).source !== nextSource) {
            entry.source = nextSource;
            migrated = true;
          }
        }
      }
      if (migrated) {
        profile.markModified('collections');
        await profile.save();
      }
      return profile;
    }

    const user = await this.userModel.findById(objectId);
    const defaultProfile: MasterProfileData = ZodProfileSchema.parse({
      basics: {
        industry: 'general',
        fullName: user?.fullName || '',
        headline: '',
        summary: '',
        avatarUrl: user?.avatarUrl || '',
        location: '',
        email: { value: user?.email || '', sensitive: true, maskMode: 'partial' },
        phone: { value: '', sensitive: true, maskMode: 'hide' },
        website: '',
        github: '',
        linkedin: '',
      },
      collections: [
        { key: 'experiences', label: 'Kinh nghiệm làm việc', entries: [] },
        { key: 'projects', label: 'Dự án', entries: [] },
        { key: 'educations', label: 'Học vấn', entries: [] },
        { key: 'skills', label: 'Kỹ năng', entries: [] },
        { key: 'languages', label: 'Ngôn ngữ', entries: [] },
      ],
    });

    profile = await this.profileModel.create({
      userId: objectId,
      basics: defaultProfile.basics,
      collections: defaultProfile.collections,
    });
    return profile;
  }

  async updateProfile(userId: string, body: unknown) {
    const parsed = ZodProfileSchema.parse(body);
    const profile = await this.getOrCreate(userId);
    profile.basics = parsed.basics;
    profile.collections = parsed.collections;
    profile.markModified('basics');
    profile.markModified('collections');
    await profile.save();
    return profile;
  }

  async upsertCollectionEntry(
    userId: string,
    collectionKey: string,
    entry: {
      id?: string;
      tags?: string[];
      source?: 'manual' | 'github' | 'import';
      sourceRef?: string;
      fields: Record<string, any>;
    },
    collectionLabel?: string,
  ) {
    const profile = await this.getOrCreate(userId);
    let col = profile.collections.find((c) => c.key === collectionKey);
    if (!col) {
      col = {
        key: collectionKey,
        label: collectionLabel || collectionKey,
        entries: [],
      };
      profile.collections.push(col);
    }

    const normalized = {
      id: entry.id || `entry_${crypto.randomBytes(4).toString('hex')}`,
      tags: entry.tags || [],
      source: this.normalizeSource(entry.source),
      sourceRef: entry.sourceRef,
      fields: entry.fields,
    };

    const existingIdx = col.entries.findIndex(
      (e) =>
        e.id === normalized.id ||
        (normalized.sourceRef && e.sourceRef && e.sourceRef === normalized.sourceRef),
    );
    if (existingIdx >= 0) {
      col.entries[existingIdx] = normalized;
    } else {
      col.entries.unshift(normalized);
    }

    profile.markModified('collections');
    await profile.save();
    return { profile, entry: normalized };
  }

  async deleteCollectionEntry(userId: string, collectionKey: string, entryId: string) {
    const profile = await this.getOrCreate(userId);
    const col = profile.collections.find((c) => c.key === collectionKey);
    if (!col) throw new NotFoundException(`Collection "${collectionKey}" không tồn tại`);
    col.entries = col.entries.filter((e) => e.id !== entryId);
    profile.markModified('collections');
    await profile.save();
    return profile;
  }

  /**
   * Converts Master Profile collections into flat CV dataStore format
   * compatible with built-in Free-form templates.
   */
  toCvDataStore(profile: MasterProfileDocument): Record<string, any> {
    const dataStore: Record<string, any> = {
      basics: profile.basics || {},
    };

    for (const col of profile.collections || []) {
      if (col.key === 'skills' || col.key === 'languages') {
        dataStore[col.key] = col.entries
          .map((e) => e.fields?.name || e.fields?.label || e.fields?.value)
          .filter(Boolean);
      } else {
        dataStore[col.key] = col.entries.map((e) => ({
          id: e.id,
          tags: e.tags,
          sourceRef: e.sourceRef,
          ...e.fields,
        }));
      }
    }
    return dataStore;
  }
}
