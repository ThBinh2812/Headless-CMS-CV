import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type MasterProfileDocument = HydratedDocument<MasterProfile>;

@Schema({ timestamps: true, collection: 'master_profiles' })
export class MasterProfile {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  basics: Record<string, any>;

  @Prop({ type: [MongooseSchema.Types.Mixed], default: [] })
  collections: Array<{
    key: string;
    label: string;
    entries: Array<{
      id: string;
      tags: string[];
      source: 'manual' | 'github_web' | 'github_mcp' | 'import';
      sourceRef?: string;
      fields: Record<string, any>;
    }>;
  }>;
}

export const MasterProfileSchema = SchemaFactory.createForClass(MasterProfile);
