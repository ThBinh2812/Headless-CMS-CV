import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ _id: false })
export class GithubIntegration {
  @Prop({ default: '' })
  username: string;

  @Prop({ default: '' })
  encryptedPat: string;

  @Prop({ default: '' })
  iv: string;

  @Prop({ default: '' })
  authTag: string;
}

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ default: '' })
  avatarUrl: string;

  @Prop({ default: false })
  isGuest: boolean;

  @Prop({ type: GithubIntegration, default: () => ({}) })
  githubIntegration: GithubIntegration;
}

export const UserSchema = SchemaFactory.createForClass(User);
