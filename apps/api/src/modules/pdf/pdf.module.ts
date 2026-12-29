import { Module } from '@nestjs/common';
import { CvsModule } from '../cvs/cvs.module';
import { PdfController } from './pdf.controller';
import { PdfService } from './pdf.service';

@Module({
  imports: [CvsModule],
  controllers: [PdfController],
  providers: [PdfService],
})
export class PdfModule {}
