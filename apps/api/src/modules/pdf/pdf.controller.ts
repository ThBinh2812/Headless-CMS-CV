import { Body, Controller, Param, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PdfExportOptions, PdfService } from './pdf.service';

@ApiTags('PDF Export (A4 ATS-Friendly)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cvs')
export class PdfController {
  constructor(private readonly pdfService: PdfService) {}

  @Post(':id/export/pdf')
  async exportPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() options: PdfExportOptions,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.pdfService.exportCvToPdf(user.userId, id, options);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    );
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  }
}
