import { Injectable, InternalServerErrorException, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Browser, chromium } from 'playwright';
import { CvsService } from '../cvs/cvs.service';

export interface PdfExportOptions {
  filename?: string;
  pageSize?: 'A4' | 'LETTER';
  scale?: number;
  printBackground?: boolean;
  maskSensitive?: boolean;
}

@Injectable()
export class PdfService implements OnModuleDestroy {
  private readonly logger = new Logger(PdfService.name);
  private browser: Browser | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly cvsService: CvsService,
  ) {}

  private sanitizeFilename(raw: string | undefined, fallbackSlug: string): string {
    const base = (raw || fallbackSlug || 'cv')
      .replace(/\.pdf$/i, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/(^-|-$)+/g, '')
      .slice(0, 80);
    return `${base || 'cv'}.pdf`;
  }

  private async getBrowser(): Promise<Browser> {
    if (this.browser && this.browser.isConnected()) {
      return this.browser;
    }
    try {
      this.browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });
      return this.browser;
    } catch (err) {
      this.logger.error(`Playwright Chromium launch failed: ${(err as Error).message}`);
      throw new InternalServerErrorException(
        'Không thể khởi chạy Chromium để xuất PDF. Hãy chạy lệnh: npx playwright install chromium',
      );
    }
  }

  async exportCvToPdf(
    userId: string,
    cvId: string,
    options: PdfExportOptions = {},
  ): Promise<{ buffer: Buffer; filename: string }> {
    const doc = await this.cvsService.getByIdForOwner(userId, cvId);
    const renderToken = await this.cvsService.signRenderToken(cvId, userId);
    const frontendUrl = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(
      /\/$/,
      '',
    );

    const pageSize: 'A4' | 'LETTER' =
      options.pageSize === 'LETTER'
        ? 'LETTER'
        : options.pageSize === 'A4'
          ? 'A4'
          : doc.theme?.pageSize === 'LETTER'
            ? 'LETTER'
            : 'A4';
    const scale =
      typeof options.scale === 'number' && !Number.isNaN(options.scale)
        ? Math.max(0.8, Math.min(1.1, options.scale))
        : 1;
    const printBackground = options.printBackground !== false;
    const maskSensitive = Boolean(options.maskSensitive);

    const params = new URLSearchParams({
      renderToken,
      maskSensitive: maskSensitive ? '1' : '0',
      inkSaver: printBackground ? '0' : '1',
      pageSize,
    });
    const targetUrl = `${frontendUrl}/render/cv/${cvId}?${params.toString()}`;

    const viewport =
      pageSize === 'LETTER' ? { width: 816, height: 1056 } : { width: 794, height: 1123 };

    const browser = await this.getBrowser();
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    try {
      await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 25_000 });
      await page.waitForSelector('[data-cv-ready="true"]', { timeout: 15_000 });
      await page.evaluate(async () => {
        if ((document as any).fonts?.ready) {
          await (document as any).fonts.ready;
        }
      });

      const pdfUint8 = await page.pdf({
        format: pageSize === 'LETTER' ? 'Letter' : 'A4',
        scale,
        printBackground,
        preferCSSPageSize: false,
        margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
      });

      return {
        buffer: Buffer.from(pdfUint8),
        filename: this.sanitizeFilename(options.filename, doc.slug || 'cv'),
      };
    } finally {
      await context.close();
    }
  }

  async onModuleDestroy() {
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
    }
  }
}
