import { Body, Controller, Get, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AgentService } from './agent.service';
import {
  CopilotEditDto,
  GenerateCvDto,
  SyncGithubRepoDto,
  TranslateCvDto,
} from './dto/agent.dto';

@ApiTags('LangChain AI Agent (JD-to-CV & Canvas ReAct Agent)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('agent')
export class AgentController {
  constructor(private readonly agentService: AgentService) {}

  @Get('status')
  status() {
    return this.agentService.getAgentStatus();
  }

  @Post('sync-github-repo')
  syncGithubRepo(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SyncGithubRepoDto,
    @Req() req: Request,
  ) {
    const abortController = new AbortController();
    req.on('close', () => {
      if (!req.complete) abortController.abort();
    });
    return this.agentService.syncGithubRepoToProfile(
      user.userId,
      body,
      undefined,
      abortController.signal,
    );
  }

  @Post('generate-cv')
  generateCv(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: GenerateCvDto,
    @Req() req: Request,
  ) {
    const abortController = new AbortController();
    req.on('close', () => {
      if (!req.complete) abortController.abort();
    });
    return this.agentService.generateCvFromJd(user.userId, body, undefined, abortController.signal);
  }

  @Post('generate-cv/stream')
  async generateCvStream(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: GenerateCvDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    const writeEvent = (event: string, data: any) => {
      if (res.writableEnded || abortController.signal.aborted) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const result = await this.agentService.generateCvFromJd(
        user.userId,
        body,
        (progress) => writeEvent('progress', progress),
        abortController.signal,
      );
      writeEvent('result', result);
    } catch (err) {
      if (!abortController.signal.aborted) {
        writeEvent('error', { message: (err as Error).message });
      }
    } finally {
      if (!res.writableEnded) res.end();
    }
  }

  @Post('cvs/:cvId/copilot')
  copilotEdit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cvId') cvId: string,
    @Body() body: CopilotEditDto,
    @Req() req: Request,
  ) {
    const abortController = new AbortController();
    req.on('close', () => {
      if (!resFinished(req)) abortController.abort();
    });
    return this.agentService.runCanvasAgent(
      user.userId,
      cvId,
      body,
      undefined,
      abortController.signal,
    );
  }

  @Post('cvs/:cvId/copilot/stream')
  async copilotEditStream(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cvId') cvId: string,
    @Body() body: CopilotEditDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    const writeEvent = (event: string, data: any) => {
      if (res.writableEnded || abortController.signal.aborted) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const result = await this.agentService.runCanvasAgent(
        user.userId,
        cvId,
        body,
        (progress) => writeEvent('progress', progress),
        abortController.signal,
      );
      writeEvent('result', result);
    } catch (err) {
      if (!abortController.signal.aborted) {
        writeEvent('error', { message: (err as Error).message });
      }
    } finally {
      if (!res.writableEnded) res.end();
    }
  }

  @Post('cvs/:cvId/translate')
  translateCv(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cvId') cvId: string,
    @Body() body: TranslateCvDto,
    @Req() req: Request,
  ) {
    const abortController = new AbortController();
    req.on('close', () => {
      if (!resFinished(req)) abortController.abort();
    });
    return this.agentService.translateCv(user.userId, cvId, body, abortController.signal);
  }
}

function resFinished(req: Request): boolean {
  return Boolean((req as any).res?.writableEnded);
}
