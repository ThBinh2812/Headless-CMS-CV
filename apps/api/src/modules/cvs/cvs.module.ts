import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProfilesModule } from '../profiles/profiles.module';
import { CvsController } from './cvs.controller';
import { CvsService } from './cvs.service';
import { CvDocumentEntity, CvDocumentSchema } from './schemas/cv-document.schema';
import { CvVersionEntity, CvVersionSchema } from './schemas/cv-version.schema';

@Module({
  imports: [
    ProfilesModule,
    MongooseModule.forFeature([
      { name: CvDocumentEntity.name, schema: CvDocumentSchema },
      { name: CvVersionEntity.name, schema: CvVersionSchema },
    ]),
  ],
  controllers: [CvsController],
  providers: [CvsService],
  exports: [CvsService],
})
export class CvsModule {}
