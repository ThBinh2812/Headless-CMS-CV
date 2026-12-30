import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlaywrightReaderService } from './playwright-reader.service';

@ApiTags('Playwright Web & GitHub Reader')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('web-reader')
export class WebReaderController {
  constructor(private readonly reader: PlaywrightReaderService) {}

  @Get('status')
  status() {
    return this.reader.getStatus();
  }

  @Post('fetch-url')
  fetchUrl(@Body() body: { url: string }, @Req() req: Request) {
    const abortController = new AbortController();
    req.on('close', () => {
      if (!req.complete) abortController.abort();
    });
    return this.reader.readWebPage(body.url, abortController.signal);
  }

  @Get('github/repos')
  listGithubRepos(@Query('username') username?: string) {
    return this.reader.listGithubUserRepos(username || '');
  }

  @Post('github/inspect')
  inspectGithubRepo(
    @Body() body: { owner?: string; repo?: string; repoUrl?: string; username?: string },
    @Req() req: Request,
  ) {
    const abortController = new AbortController();
    req.on('close', () => {
      if (!req.complete) abortController.abort();
    });
    return this.reader.inspectGithubRepo(body, body.username, abortController.signal);
  }
}
