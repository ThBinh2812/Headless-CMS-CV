import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type CvDoc = HydratedDocument<CvDocumentEntity>;

@Schema({ timestamps: true, collection: 'cv_documents' })
export class CvDocumentEntity {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ enum: ['private', 'unlisted', 'public'], default: 'private' })
  visibility: 'private' | 'unlisted' | 'public';

  @Prop({ default: true })
  hideSensitiveOnPublic: boolean;

  @Prop({ required: true, unique: true, index: true })
  shareToken: string;

  @Prop({ default: 'modern-sidebar' })
  templateSlug: string;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  targetJob: Record<string, any> | null;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  theme: Record<string, any>;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  dataStore: Record<string, any>;

  @Prop({ type: [MongooseSchema.Types.Mixed], required: true })
  pages: Array<Record<string, any>>;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  nodes: Record<string, any>;

  @Prop({ default: 1 })
  version: number;
}

export const CvDocumentSchema = SchemaFactory.createForClass(CvDocumentEntity);
