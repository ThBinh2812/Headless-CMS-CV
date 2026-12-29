import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ProfilesService } from './profiles.service';

@ApiTags('Master Profile (Headless Content Vault)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get()
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.profilesService.getOrCreate(user.userId);
  }

  @Put()
  updateMyProfile(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.profilesService.updateProfile(user.userId, body);
  }

  @Post('collections/:key/entries')
  upsertEntry(
    @CurrentUser() user: AuthenticatedUser,
    @Param('key') key: string,
    @Body()
    body: {
      id?: string;
      tags?: string[];
      source?: 'manual' | 'github_mcp' | 'import';
      sourceRef?: string;
      collectionLabel?: string;
      fields: Record<string, any>;
    },
  ) {
    return this.profilesService.upsertCollectionEntry(
      user.userId,
      key,
      body,
      body.collectionLabel,
    );
  }

  @Delete('collections/:key/entries/:entryId')
  deleteEntry(
    @CurrentUser() user: AuthenticatedUser,
    @Param('key') key: string,
    @Param('entryId') entryId: string,
  ) {
    return this.profilesService.deleteCollectionEntry(user.userId, key, entryId);
  }
}
