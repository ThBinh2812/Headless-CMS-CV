import { BadRequestException, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Browser, BrowserContext, chromium } from 'playwright';

export interface WebPageReadResult {
  url: string;
  finalUrl: string;
  title: string;
  text: string;
  charCount: number;
  cached: boolean;
}

export interface GithubRepoSummary {
  owner: string;
  name: string;
  fullName: string;
  description: string;
  language: string;
  updatedAt: string;
  htmlUrl: string;
}

export interface RepoInspectionReport {
  owner: string;
  repo: string;
  repoUrl: string;
  sourceEngine: 'playwright';
  stepsExecuted: string[];
  about: string;
  topics: string[];
  rootFiles: string[];
  readme: string;
  manifests: Record<string, string>;
  recentCommits: string[];
  contributorUsername: string;
  contributorCommits: string[];
  cached: boolean;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_WEBPAGE_CHARS = 5500;
const MAX_README_CHARS = 2200;
const CACHE_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class PlaywrightReaderService implements OnModuleDestroy {
  private readonly logger = new Logger(PlaywrightReaderService.name);
  private browser: Browser | null = null;
  private readonly pageCache = new Map<string, CacheEntry<WebPageReadResult>>();
  private readonly repoCache = new Map<string, CacheEntry<RepoInspectionReport>>();

  getStatus() {
    return {
      engine: 'playwright',
      ready: true,
      supports: ['web_page_jd', 'github_public_repo', 'github_user_repos'],
    };
  }

  private async getBrowser(): Promise<Browser> {
    if (this.browser && this.browser.isConnected()) {
      return this.browser;
    }
    this.browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    });
    return this.browser;
  }

  private async createLightweightContext(): Promise<BrowserContext> {
    const browser = await this.getBrowser();
    const context = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 800 },
      locale: 'vi-VN',
    });

    // Block heavy non-text assets so page loads are fast and low-memory
    await context.route('**/*', (route) => {
      const type = route.request().resourceType();
      if (type === 'image' || type === 'media' || type === 'font' || type === 'stylesheet') {
        return route.abort();
      }
      return route.continue();
    });
    return context;
  }

  private validateExternalUrl(rawUrl: string): URL {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) {
      throw new BadRequestException('Vui lòng nhập đường dẫn URL hợp lệ.');
    }
    let parsed: URL;
    try {
      parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    } catch {
      throw new BadRequestException('Đường dẫn URL không đúng định dạng.');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new BadRequestException('Chỉ hỗ trợ đường dẫn http:// hoặc https://.');
    }

    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      throw new BadRequestException('Không hỗ trợ truy cập địa chỉ mạng nội bộ.');
    }

    return parsed;
  }

  parseGithubOwnerRepo(input: { owner?: string; repo?: string; repoUrl?: string }): {
    owner: string;
    repo: string;
  } {
    if (input.owner?.trim() && input.repo?.trim()) {
      return {
        owner: input.owner.trim(),
        repo: input.repo.trim().replace(/\.git$/i, ''),
      };
    }
    const raw = (input.repoUrl || '').trim();
    const cleaned = raw
      .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/[?#].*$/, '')
      .replace(/^\/+|\/+$/g, '');
    const [owner, repo] = cleaned.split('/');
    if (!owner || !repo) {
      throw new BadRequestException(
        'Link repo GitHub không hợp lệ. Vui lòng nhập dạng https://github.com/owner/repo hoặc owner/repo.',
      );
    }
    return { owner, repo };
  }

  /**
   * Reads clean main content from any external web page (JD posting, portfolio, blog)
   * using headless Playwright with anti-bot detection and token-saving text cleanup.
   */
  async readWebPage(rawUrl: string, signal?: AbortSignal): Promise<WebPageReadResult> {
    if (signal?.aborted) throw new Error('Request aborted by client');
    const url = this.validateExternalUrl(rawUrl);
    const cacheKey = url.toString();

    const cached = this.pageCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.value, cached: true };
    }

    const context = await this.createLightweightContext();
    const page = await context.newPage();

    try {
      const response = await page.goto(cacheKey, {
        waitUntil: 'domcontentloaded',
        timeout: 22_000,
      });

      if (signal?.aborted) throw new Error('Request aborted by client');

      // Brief settle window for client-rendered SPA pages (Next.js / React / Vue)
      await page.waitForTimeout(1200);

      const status = response?.status() ?? 200;
      const finalUrl = page.url();

      const extracted = await page.evaluate(() => {
        const title = document.title || '';

        // Remove non-content noise before extracting text
        const clone = document.body ? (document.body.cloneNode(true) as HTMLElement) : null;
        if (!clone) return { title, text: '' };

        const noiseSelectors = [
          'script',
          'style',
          'noscript',
          'svg',
          'iframe',
          'nav',
          'footer',
          'aside',
          '[role="navigation"]',
          '[role="banner"]',
          '[role="contentinfo"]',
          '[aria-hidden="true"]',
        ];
        clone.querySelectorAll(noiseSelectors.join(',')).forEach((el) => el.remove());

        const mainRoot =
          clone.querySelector('main') ||
          clone.querySelector('article') ||
          clone.querySelector('[role="main"]') ||
          clone;

        const rawText = (mainRoot as HTMLElement).innerText || mainRoot.textContent || '';
        return { title, text: rawText };
      });

      const cleanedText = this.normalizeCleanText(extracted.text).slice(0, MAX_WEBPAGE_CHARS);
      const lowerSample = `${extracted.title} ${cleanedText.slice(0, 500)}`.toLowerCase();

      const looksBlocked =
        status === 403 ||
        status === 429 ||
        lowerSample.includes('just a moment...') ||
        lowerSample.includes('verify you are human') ||
        lowerSample.includes('attention required! | cloudflare') ||
        lowerSample.includes('enable javascript and cookies to continue') ||
        lowerSample.includes('access denied');

      if (looksBlocked) {
        throw new BadRequestException(
          'Trang web này đang bật bảo vệ chống bot hoặc yêu cầu đăng nhập nên không thể đọc tự động. Vui lòng copy và dán trực tiếp nội dung vào ô văn bản.',
        );
      }

      if (cleanedText.length < 60) {
        throw new BadRequestException(
          'Không trích xuất được đủ nội dung văn bản từ đường dẫn này (có thể trang yêu cầu đăng nhập). Vui lòng dán trực tiếp nội dung JD.',
        );
      }

      const result: WebPageReadResult = {
        url: cacheKey,
        finalUrl,
        title: extracted.title.trim(),
        text: cleanedText,
        charCount: cleanedText.length,
        cached: false,
      };

      this.putCache(this.pageCache, cacheKey, result);
      return result;
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      this.logger.warn(`Playwright readWebPage failed for ${cacheKey}: ${(err as Error).message}`);
      throw new BadRequestException(
        `Không thể đọc trang web (${(err as Error).message}). Vui lòng kiểm tra lại đường dẫn hoặc dán nội dung trực tiếp.`,
      );
    } finally {
      await context.close().catch(() => {});
    }
  }

  /**
   * Lists public repositories for a GitHub username directly via Playwright browser.
   */
  async listGithubUserRepos(username: string): Promise<GithubRepoSummary[]> {
    const cleanUser = (username || '').trim().replace(/^@/, '');
    if (!cleanUser) {
      throw new BadRequestException('Vui lòng nhập GitHub username của bạn.');
    }

    const context = await this.createLightweightContext();
    const page = await context.newPage();

    try {
      const targetUrl = `https://github.com/${encodeURIComponent(cleanUser)}?tab=repositories&sort=updated`;
      const response = await page.goto(targetUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 20_000,
      });

      if (response?.status() === 404) {
        throw new BadRequestException(`Không tìm thấy tài khoản GitHub "${cleanUser}".`);
      }

      await page.waitForTimeout(800);

      const items = await page.evaluate((user) => {
        const rows = Array.from(document.querySelectorAll('#user-repositories-list li'));
        return rows.slice(0, 20).map((li) => {
          const link = li.querySelector('h3 a') as HTMLAnchorElement | null;
          const name = (link?.textContent || '').trim();
          const href = link?.getAttribute('href') || `/${user}/${name}`;
          const desc = (li.querySelector('p[itemprop="description"]')?.textContent || '').trim();
          const lang = (
            li.querySelector('span[itemprop="programmingLanguage"]')?.textContent || ''
          ).trim();
          const updatedAt =
            li.querySelector('relative-time')?.getAttribute('datetime') || '';
          const parts = href.replace(/^\//, '').split('/');
          const owner = parts[0] || user;
          const repoName = parts[1] || name;
          return {
            owner,
            name: repoName,
            fullName: `${owner}/${repoName}`,
            description: desc,
            language: lang,
            updatedAt,
            htmlUrl: `https://github.com/${owner}/${repoName}`,
          };
        });
      }, cleanUser);

      return items.filter((r) => Boolean(r.name));
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(
        `Không thể tải danh sách repo từ GitHub: ${(err as Error).message}`,
      );
    } finally {
      await context.close().catch(() => {});
    }
  }

  /**
   * Inspects a public GitHub repository using Playwright (page structure, README, commits)
   * plus direct raw manifest fetching + TypeScript compression (~80% token reduction).
   */
  async inspectGithubRepo(
    input: { owner?: string; repo?: string; repoUrl?: string },
    contributorUsername?: string,
    signal?: AbortSignal,
  ): Promise<RepoInspectionReport> {
    if (signal?.aborted) throw new Error('Request aborted by client');
    const { owner, repo } = this.parseGithubOwnerRepo(input);
    const cleanUser = (contributorUsername || '').trim().replace(/^@/, '');
    const cacheKey = `${owner.toLowerCase()}/${repo.toLowerCase()}::${cleanUser.toLowerCase()}`;

    const cached = this.repoCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.value, cached: true };
    }

    const repoUrl = `https://github.com/${owner}/${repo}`;
    const stepsExecuted: string[] = [];
    const context = await this.createLightweightContext();
    const page = await context.newPage();

    try {
      // 1. Visit repository homepage via Playwright
      stepsExecuted.push(`Playwright: mở trang ${owner}/${repo}`);
      const response = await page.goto(repoUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 22_000,
      });

      if (response?.status() === 404) {
        throw new BadRequestException(
          `Không tìm thấy repo công khai "${owner}/${repo}" trên GitHub (hoặc repo đang ở chế độ riêng tư).`,
        );
      }

      await page.waitForTimeout(1000);
      if (signal?.aborted) throw new Error('Request aborted by client');

      const homeData = await page.evaluate(() => {
        // About description & topics
        const aboutEl = document.querySelector('.Layout-sidebar p.f4');
        const about = (aboutEl?.textContent || '').trim();
        const topics = Array.from(document.querySelectorAll('.Layout-sidebar a.topic-tag'))
          .map((a) => (a.textContent || '').trim())
          .filter(Boolean)
          .slice(0, 12);

        // Root file/folder listing
        const fileLinks = Array.from(
          document.querySelectorAll(
            'table[aria-labelledby="folders-and-files"] a.Link--primary, div[role="rowheader"] a.Link--primary',
          ),
        );
        const rootSet = new Set<string>();
        for (const a of fileLinks) {
          const href = a.getAttribute('href') || '';
          const label = (a.textContent || '').trim();
          if (!label || label === '..') continue;
          const isDir = href.includes('/tree/');
          rootSet.add(`${isDir ? '[dir] ' : ''}${label}`);
        }

        // Rendered README text
        const readmeEl =
          document.querySelector('#readme article.markdown-body') ||
          document.querySelector('article.markdown-body');
        let readmeText = '';
        if (readmeEl) {
          const clone = readmeEl.cloneNode(true) as HTMLElement;
          clone.querySelectorAll('pre, img, svg, script, style').forEach((el) => el.remove());
          readmeText = clone.innerText || clone.textContent || '';
        }

        return {
          about,
          topics,
          rootFiles: Array.from(rootSet).slice(0, 40),
          readmeText,
        };
      });

      const readme = this.normalizeCleanText(homeData.readmeText).slice(0, MAX_README_CHARS);

      // 2. Fetch and compress tech-stack manifests (root + common monorepo sub-apps)
      const manifests: Record<string, string> = {};
      const hasDir = (name: string) =>
        homeData.rootFiles.some((f) => f.toLowerCase() === `[dir] ${name.toLowerCase()}`);
      const hasFile = (name: string) =>
        homeData.rootFiles.length === 0 ||
        homeData.rootFiles.some((f) => f.toLowerCase() === name.toLowerCase());

      const manifestCandidates = [
        'package.json',
        'pyproject.toml',
        'requirements.txt',
        'pom.xml',
        'go.mod',
        'Cargo.toml',
        'composer.json',
      ].filter((f) => hasFile(f));

      const monorepoCandidates: Array<[string, string]> = [
        ['apps', 'apps/web/package.json'],
        ['apps', 'apps/api/package.json'],
        ['client', 'client/package.json'],
        ['server', 'server/package.json'],
        ['frontend', 'frontend/package.json'],
        ['backend', 'backend/package.json'],
      ];
      for (const [dir, path] of monorepoCandidates) {
        if (hasDir(dir)) manifestCandidates.push(path);
      }

      if (manifestCandidates.length > 0) {
        stepsExecuted.push(`Đọc & nén ${manifestCandidates.length} file cấu hình tech stack`);
        await Promise.all(
          manifestCandidates.map(async (filePath) => {
            const raw = await this.fetchRawGithubFile(owner, repo, filePath, signal);
            if (raw) {
              manifests[filePath] = this.compressManifest(filePath, raw);
            }
          }),
        );
      }

      // 3. Read recent commits (and contributor-filtered commits when username is given) via Playwright
      const recentCommits = await this.readCommitsPage(page, `${repoUrl}/commits`, signal);
      stepsExecuted.push(`Playwright: đọc ${recentCommits.length} commit gần nhất`);

      let contributorCommits: string[] = [];
      if (cleanUser) {
        contributorCommits = await this.readCommitsPage(
          page,
          `${repoUrl}/commits?author=${encodeURIComponent(cleanUser)}`,
          signal,
        );
        stepsExecuted.push(
          `Playwright: lọc ${contributorCommits.length} commit của @${cleanUser}`,
        );
      }

      const report: RepoInspectionReport = {
        owner,
        repo,
        repoUrl,
        sourceEngine: 'playwright',
        stepsExecuted,
        about: homeData.about,
        topics: homeData.topics,
        rootFiles: homeData.rootFiles,
        readme,
        manifests,
        recentCommits,
        contributorUsername: cleanUser,
        contributorCommits,
        cached: false,
      };

      this.putCache(this.repoCache, cacheKey, report);
      return report;
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      this.logger.warn(`inspectGithubRepo failed for ${repoUrl}: ${(err as Error).message}`);
      throw new BadRequestException(
        `Không thể phân tích kho mã nguồn ${owner}/${repo}: ${(err as Error).message}`,
      );
    } finally {
      await context.close().catch(() => {});
    }
  }

  private async readCommitsPage(
    page: any,
    commitsUrl: string,
    signal?: AbortSignal,
  ): Promise<string[]> {
    if (signal?.aborted) return [];
    try {
      await page.goto(commitsUrl, { waitUntil: 'domcontentloaded', timeout: 15_000 });
      await page.waitForTimeout(800);
      const commits: string[] = await page.evaluate(() => {
        const links = Array.from(
          document.querySelectorAll(
            'li[data-testid="commit-row-item"] a[data-pjax="true"], li[data-testid="commit-row-item"] h4 a, .TimelineItem-body a.Link--primary',
          ),
        );
        const seen = new Set<string>();
        const out: string[] = [];
        for (const el of links) {
          const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!text || text.length < 4 || seen.has(text)) continue;
          seen.add(text);
          out.push(text.slice(0, 140));
          if (out.length >= 10) break;
        }
        return out;
      });
      return commits;
    } catch {
      return [];
    }
  }

  private async fetchRawGithubFile(
    owner: string,
    repo: string,
    filePath: string,
    signal?: AbortSignal,
  ): Promise<string | null> {
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${filePath}`,
        {
          headers: { 'User-Agent': 'ModuCV-PlaywrightReader/2.0' },
          signal,
        },
      );
      if (!res.ok) return null;
      return await res.text();
    } catch {
      return null;
    }
  }

  /**
   * Compresses package manifests deterministically in TypeScript to cut LLM input tokens by ~85%.
   */
  private compressManifest(filePath: string, raw: string): string {
    if (filePath.endsWith('package.json')) {
      try {
        const pkg = JSON.parse(raw);
        const deps = Object.keys(pkg.dependencies || {});
        const devDeps = Object.keys(pkg.devDependencies || {}).filter(
          (d) => !d.startsWith('@types/') && !d.includes('eslint') && !d.includes('prettier'),
        );
        return JSON.stringify({
          name: pkg.name,
          description: pkg.description,
          dependencies: deps.slice(0, 30),
          devDependencies: devDeps.slice(0, 12),
        });
      } catch {
        return raw.slice(0, 600);
      }
    }
    if (filePath.endsWith('pom.xml')) {
      const artifacts = Array.from(raw.matchAll(/<artifactId>([^<]+)<\/artifactId>/g))
        .map((m) => m[1])
        .slice(0, 25);
      return artifacts.length > 0 ? `Maven artifacts: ${artifacts.join(', ')}` : raw.slice(0, 800);
    }
    return this.normalizeCleanText(raw).slice(0, 800);
  }

  private normalizeCleanText(raw: string): string {
    return (raw || '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  private putCache<T>(store: Map<string, CacheEntry<T>>, key: string, value: T) {
    if (store.size > 60) {
      const oldest = store.keys().next().value;
      if (oldest) store.delete(oldest);
    }
    store.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  async onModuleDestroy() {
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
    }
  }
}
