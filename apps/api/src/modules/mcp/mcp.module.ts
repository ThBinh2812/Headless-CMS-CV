import { Module } from '@nestjs/common';
import { GithubMcpService } from './github-mcp.service';
import { McpController } from './mcp.controller';

@Module({
  controllers: [McpController],
  providers: [GithubMcpService],
  exports: [GithubMcpService],
})
export class McpModule {}
