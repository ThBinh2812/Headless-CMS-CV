import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from '../users/schemas/user.schema';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { MasterProfile, MasterProfileSchema } from './schemas/master-profile.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: MasterProfile.name, schema: MasterProfileSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [ProfilesController],
  providers: [ProfilesService],
  exports: [ProfilesService],
})
export class ProfilesModule {}
