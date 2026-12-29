import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CvsService } from './cvs.service';

@ApiTags('CV Documents (Headless CMS)')
@Controller()
export class CvsController {
  constructor(private readonly cvsService: CvsService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('cvs')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.cvsService.listMine(user.userId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('cvs')
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.cvsService.create(user.userId, body || {});
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('cvs/:id')
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.cvsService.getByIdForOwner(user.userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('cvs/:id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.cvsService.update(user.userId, id, body);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('cvs/:id/patch')
  patch(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { operations: unknown[]; commitMessage?: string },
  ) {
    return this.cvsService.applyPatches(
      user.userId,
      id,
      body.operations || [],
      body.commitMessage,
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('cvs/:id/duplicate')
  duplicate(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.cvsService.duplicate(user.userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('cvs/:id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.cvsService.remove(user.userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('cvs/:id/versions')
  listVersions(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.cvsService.listVersions(user.userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('cvs/:id/versions')
  async saveVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { commitMessage?: string },
  ) {
    const doc = await this.cvsService.getByIdForOwner(user.userId, id);
    return this.cvsService.createVersionSnapshot(
      doc,
      body.commitMessage || `Manual checkpoint v${doc.version}`,
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('cvs/:id/versions/:versionId/restore')
  restoreVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
  ) {
    return this.cvsService.restoreVersion(user.userId, id, versionId);
  }

  // Headless Public API (respects hideSensitiveOnPublic)
  @Get('public/cvs/:slugOrToken')
  getPublic(@Param('slugOrToken') slugOrToken: string) {
    return this.cvsService.getPublicCv(slugOrToken);
  }

  // Dedicated internal route consumed by Playwright PDF exporter
  @Get('cvs/:id/render-payload')
  getRenderPayload(
    @Param('id') id: string,
    @Query('renderToken') renderToken: string,
  ) {
    return this.cvsService.getRenderPayload(id, renderToken);
  }
}
