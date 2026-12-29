import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GithubMcpService } from './github-mcp.service';

@ApiTags('GitHub MCP Integration')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('mcp/github')
export class McpController {
  constructor(private readonly githubMcp: GithubMcpService) {}

  @Get('status')
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.githubMcp.getStatus(user.userId);
  }

  @Get('tools')
  listTools(@CurrentUser() user: AuthenticatedUser) {
    return this.githubMcp.listAvailableTools(user.userId);
  }

  @Get('repos')
  listRepos(
    @CurrentUser() user: AuthenticatedUser,
    @Query('username') username?: string,
  ) {
    return this.githubMcp.listUserRepositories(user.userId, username);
  }

  @Post('inspect')
  inspectRepo(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { owner: string; repo: string; username?: string },
  ) {
    return this.githubMcp.inspectRepository(user.userId, body.owner, body.repo, body.username);
  }
}
