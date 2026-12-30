import { Module } from '@nestjs/common';
import { PlaywrightReaderService } from './playwright-reader.service';
import { WebReaderController } from './web-reader.controller';

@Module({
  controllers: [WebReaderController],
  providers: [PlaywrightReaderService],
  exports: [PlaywrightReaderService],
})
export class WebReaderModule {}
