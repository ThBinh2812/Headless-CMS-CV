import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { AuthService } from '../auth/auth.service';

export interface RepoInspectionReport {
  owner: string;
  repo: string;
  mcpTransport: 'stdio' | 'sse';
  toolCallsExecuted: string[];
  rootFiles: string[];
  readme: string;
  manifests: Record<string, string>;
  recentCommits: string[];
  contributorUsername: string;
  contributorCommits: string[];
}

@Injectable()
export class GithubMcpService {
  private readonly logger = new Logger(GithubMcpService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly authService: AuthService,
  ) {}

  /**
   * Uses server-configured GITHUB_PERSONAL_ACCESS_TOKEN from `.env` so users
   * only need to enter their GitHub username + repo link (zero PAT setup required).
   */
  private async resolveGithubToken(userId: string): Promise<{ username: string; pat: string }> {
    const userGh = await this.authService.getDecryptedGithubPat(userId);
    const envPat = this.config.get<string>('GITHUB_PERSONAL_ACCESS_TOKEN') || '';
    return {
      username: userGh.username || '',
      pat: envPat || userGh.pat || '',
    };
  }

  private async withMcpClient<T>(
    userId: string,
    fn: (client: Client, transportType: 'stdio' | 'sse') => Promise<T>,
  ): Promise<T> {
    const enabled = (this.config.get<string>('GITHUB_MCP_ENABLED') ?? 'true') !== 'false';
    if (!enabled) {
      throw new BadRequestException('GitHub MCP Server đang bị tắt trong cấu hình .env');
    }

    const transportType = (this.config.get<string>('GITHUB_MCP_TRANSPORT') || 'stdio') as
      | 'stdio'
      | 'sse';
    const { pat } = await this.resolveGithubToken(userId);

    const client = new Client(
      { name: 'headless-cms-cv-v2-agent', version: '2.0.0' },
      { capabilities: {} },
    );

    let transport: StdioClientTransport | SSEClientTransport;

    if (transportType === 'sse') {
      const mcpUrl = this.config.get<string>('GITHUB_MCP_URL');
      if (!mcpUrl) {
        throw new BadRequestException('GITHUB_MCP_URL chưa được cấu hình cho SSE transport');
      }
      transport = new SSEClientTransport(new URL(mcpUrl));
    } else {
      let command = this.config.get<string>('GITHUB_MCP_COMMAND') || 'npx';
      if (process.platform === 'win32' && command === 'npx') {
        command = 'npx.cmd';
      }
      const rawArgs =
        this.config.get<string>('GITHUB_MCP_ARGS') || '-y,@modelcontextprotocol/server-github';
      const args = rawArgs
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);

      const env: Record<string, string> = {};
      for (const [k, v] of Object.entries(process.env)) {
        if (typeof v === 'string') env[k] = v;
      }
      if (pat) {
        env.GITHUB_PERSONAL_ACCESS_TOKEN = pat;
      }

      transport = new StdioClientTransport({
        command,
        args,
        env,
        stderr: 'pipe',
      });
    }

    try {
      await client.connect(transport);
      return await fn(client, transportType);
    } finally {
      try {
        await client.close();
      } catch (err) {
        this.logger.debug(`Error closing MCP client: ${(err as Error)?.message}`);
      }
    }
  }

  private extractTextContent(result: any): string {
    if (!result) return '';
    if (typeof result === 'string') return result;
    if (Array.isArray(result.content)) {
      return result.content
        .map((item: any) => {
          if (item.type === 'text') return item.text;
          return JSON.stringify(item);
        })
        .join('\n');
    }
    return JSON.stringify(result);
  }

  private tryDecodeGithubContent(rawText: string): string {
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed.content === 'string' && parsed.encoding === 'base64') {
        return Buffer.from(parsed.content.replace(/\n/g, ''), 'base64').toString('utf8');
      }
      if (typeof parsed === 'string') return parsed;
      return rawText;
    } catch {
      return rawText;
    }
  }

  async getStatus(userId: string) {
    const { username, pat } = await this.resolveGithubToken(userId);
    const transport = this.config.get<string>('GITHUB_MCP_TRANSPORT') || 'stdio';
    const command = this.config.get<string>('GITHUB_MCP_COMMAND') || 'npx';
    const args = this.config.get<string>('GITHUB_MCP_ARGS') || '-y,@modelcontextprotocol/server-github';

    return {
      enabled: (this.config.get<string>('GITHUB_MCP_ENABLED') ?? 'true') !== 'false',
      transport,
      command: transport === 'stdio' ? `${command} ${args.replace(/,/g, ' ')}` : this.config.get<string>('GITHUB_MCP_URL'),
      hasToken: Boolean(pat),
      configuredUsername: username,
    };
  }

  async listAvailableTools(userId: string) {
    return this.withMcpClient(userId, async (client, transportType) => {
      const res = await client.listTools();
      return {
        transport: transportType,
        tools: (res.tools || []).map((t) => ({
          name: t.name,
          description: t.description || '',
        })),
      };
    });
  }

  async listUserRepositories(userId: string, usernameOverride?: string) {
    const { username } = await this.resolveGithubToken(userId);
    const targetUser = (usernameOverride || username || '').trim();
    if (!targetUser) {
      throw new BadRequestException(
        'Vui lòng nhập GitHub username hoặc cấu hình trong phần GitHub Settings',
      );
    }

    return this.withMcpClient(userId, async (client) => {
      const result = await client.callTool({
        name: 'search_repositories',
        arguments: {
          query: `user:${targetUser}`,
          perPage: 20,
        },
      });
      const text = this.extractTextContent(result);
      try {
        const parsed = JSON.parse(text);
        const items = Array.isArray(parsed) ? parsed : parsed.items || [];
        return items.map((r: any) => ({
          owner: r.owner?.login || targetUser,
          name: r.name,
          fullName: r.full_name || `${targetUser}/${r.name}`,
          description: r.description || '',
          language: r.language || '',
          stars: r.stargazers_count || 0,
          updatedAt: r.updated_at || '',
          htmlUrl: r.html_url || `https://github.com/${targetUser}/${r.name}`,
        }));
      } catch {
        return { raw: text };
      }
    });
  }

  /**
   * Uses official GitHub MCP Server tools to inspect repository architecture,
   * README, root + monorepo package manifests, and contributor-specific commits.
   */
  async inspectRepository(
    userId: string,
    owner: string,
    repo: string,
    contributorUsernameOverride?: string,
  ): Promise<RepoInspectionReport> {
    if (!owner || !repo) {
      throw new BadRequestException('Cần cung cấp đầy đủ owner và tên repo GitHub');
    }

    const { username: savedUsername } = await this.resolveGithubToken(userId);
    const contributorUsername = (contributorUsernameOverride || savedUsername || '').trim();

    return this.withMcpClient(userId, async (client, transportType) => {
      const toolCallsExecuted: string[] = [];
      let rootFiles: string[] = [];
      let readme = '';
      const manifests: Record<string, string> = {};
      const recentCommits: string[] = [];
      const contributorCommits: string[] = [];

      // 1. Read root directory tree
      try {
        toolCallsExecuted.push(`get_file_contents(${owner}/${repo}:/)`);
        const rootRes = await client.callTool({
          name: 'get_file_contents',
          arguments: { owner, repo, path: '' },
        });
        const rootText = this.extractTextContent(rootRes);
        const parsed = JSON.parse(rootText);
        if (Array.isArray(parsed)) {
          rootFiles = parsed.map((f: any) => `${f.type === 'dir' ? '[dir] ' : ''}${f.name}`);
        }
      } catch (err) {
        this.logger.warn(`Failed to list root for ${owner}/${repo}: ${(err as Error).message}`);
      }

      // 2. Read README
      const readmeCandidates = ['README.md', 'readme.md', 'README.MD'];
      for (const candidate of readmeCandidates) {
        if (rootFiles.length > 0 && !rootFiles.some((f) => f.toLowerCase() === candidate.toLowerCase())) {
          continue;
        }
        try {
          toolCallsExecuted.push(`get_file_contents(${owner}/${repo}:${candidate})`);
          const res = await client.callTool({
            name: 'get_file_contents',
            arguments: { owner, repo, path: candidate },
          });
          const decoded = this.tryDecodeGithubContent(this.extractTextContent(res));
          if (decoded && !decoded.startsWith('Error')) {
            readme = decoded.slice(0, 6000);
            break;
          }
        } catch {
          // try next candidate
        }
      }

      // 3. Read key tech-stack manifest files (root + common monorepo sub-apps)
      const manifestCandidates = [
        'package.json',
        'pyproject.toml',
        'requirements.txt',
        'pom.xml',
        'go.mod',
        'Cargo.toml',
        'composer.json',
      ];
      const hasDir = (name: string) =>
        rootFiles.some((f) => f.toLowerCase() === `[dir] ${name.toLowerCase()}`);

      const manifestPaths: string[] = manifestCandidates.filter(
        (file) => rootFiles.length === 0 || rootFiles.includes(file),
      );
      const monorepoSubdirs = [
        ['apps', 'apps/web/package.json'],
        ['apps', 'apps/api/package.json'],
        ['client', 'client/package.json'],
        ['server', 'server/package.json'],
        ['frontend', 'frontend/package.json'],
        ['backend', 'backend/package.json'],
      ] as const;
      for (const [topDir, path] of monorepoSubdirs) {
        if (hasDir(topDir)) {
          manifestPaths.push(path);
        }
      }

      for (const filePath of manifestPaths) {
        try {
          toolCallsExecuted.push(`get_file_contents(${owner}/${repo}:${filePath})`);
          const res = await client.callTool({
            name: 'get_file_contents',
            arguments: { owner, repo, path: filePath },
          });
          const decoded = this.tryDecodeGithubContent(this.extractTextContent(res));
          if (decoded && !decoded.startsWith('Error') && !decoded.includes('"message":"Not Found"')) {
            manifests[filePath] = decoded.slice(0, 3000);
          }
        } catch {
          // skip missing file
        }
      }

      // 4. Read commits & filter contributions by candidate's GitHub username when provided
      try {
        toolCallsExecuted.push(`list_commits(${owner}/${repo})`);
        const commitsRes = await client.callTool({
          name: 'list_commits',
          arguments: { owner, repo, perPage: 25 },
        });
        const commitsText = this.extractTextContent(commitsRes);
        const parsed = JSON.parse(commitsText);
        if (Array.isArray(parsed)) {
          const lowerUser = contributorUsername.toLowerCase();
          for (const c of parsed) {
            const msg = c.commit?.message?.split('\n')[0] || '';
            const date = c.commit?.author?.date?.slice(0, 10) || '';
            const authorLogin = String(c.author?.login || '').toLowerCase();
            const authorName = String(c.commit?.author?.name || '').toLowerCase();
            if (!msg) continue;

            const formatted = `${date}: ${msg}`;
            if (recentCommits.length < 10) {
              recentCommits.push(formatted);
            }
            if (
              lowerUser &&
              (authorLogin === lowerUser || authorName.includes(lowerUser)) &&
              contributorCommits.length < 10
            ) {
              contributorCommits.push(formatted);
            }
          }
        }
      } catch (err) {
        this.logger.debug(`list_commits skipped: ${(err as Error).message}`);
      }

      return {
        owner,
        repo,
        mcpTransport: transportType,
        toolCallsExecuted,
        rootFiles,
        readme,
        manifests,
        recentCommits,
        contributorUsername,
        contributorCommits,
      };
    });
  }
}
