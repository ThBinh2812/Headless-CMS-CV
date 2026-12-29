import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type CvVersionDoc = HydratedDocument<CvVersionEntity>;

@Schema({ timestamps: true, collection: 'cv_versions' })
export class CvVersionEntity {
  @Prop({ type: Types.ObjectId, ref: 'CvDocumentEntity', required: true, index: true })
  cvId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  ownerId: Types.ObjectId;

  @Prop({ required: true })
  versionNumber: number;

  @Prop({ default: 'Manual snapshot' })
  commitMessage: string;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  snapshot: {
    theme: Record<string, any>;
    dataStore: Record<string, any>;
    pages: Array<Record<string, any>>;
    nodes: Record<string, any>;
  };
}

export const CvVersionSchema = SchemaFactory.createForClass(CvVersionEntity);
