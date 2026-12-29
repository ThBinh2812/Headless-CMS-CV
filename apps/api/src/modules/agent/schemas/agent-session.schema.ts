import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type AgentSessionDoc = HydratedDocument<AgentSession>;

@Schema({ timestamps: true, collection: 'agent_sessions' })
export class AgentSession {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'CvDocumentEntity', default: null, index: true })
  cvId: Types.ObjectId | null;

  @Prop({ enum: ['generate_cv', 'copilot_edit', 'github_sync'], required: true })
  mode: 'generate_cv' | 'copilot_edit' | 'github_sync';

  @Prop({ default: '' })
  prompt: string;

  @Prop({ type: [MongooseSchema.Types.Mixed], default: [] })
  steps: Array<{ step: string; detail: string; timestamp: string }>;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  resultSummary: Record<string, any> | null;
}

export const AgentSessionSchema = SchemaFactory.createForClass(AgentSession);
