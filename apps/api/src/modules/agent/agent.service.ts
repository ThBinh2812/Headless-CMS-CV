import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  applyPatchOperations,
  buildLayoutOutline,
  collectScopedNodeDetails,
  COMPONENT_REGISTRY,
  CvDocumentState,
  LayoutBlueprintId,
  LayoutOutline,
  PatchOperation,
  PatchOperationSchema,
  validateLayoutSanity,
} from '@cv-cms/shared';
import { Model, Types } from 'mongoose';
import { z } from 'zod';
import { CvsService } from '../cvs/cvs.service';
import { GithubMcpService, RepoInspectionReport } from '../mcp/github-mcp.service';
import { ProfilesService } from '../profiles/profiles.service';
import { LlmService } from './llm.service';
import { AgentSession, AgentSessionDoc } from './schemas/agent-session.schema';

export type ProgressCallback = (event: {
  step: string;
  detail: string;
  data?: any;
}) => void;

@Injectable()
export class AgentService {
  private readonly logger = new Logger(AgentService.name);
  private readonly outlineCache = new Map<string, LayoutOutline>();

  constructor(
    private readonly llm: LlmService,
    private readonly githubMcp: GithubMcpService,
    private readonly profilesService: ProfilesService,
    private readonly cvsService: CvsService,
    @InjectModel(AgentSession.name)
    private readonly sessionModel: Model<AgentSessionDoc>,
  ) {}

  getAgentStatus() {
    return {
      llm: this.llm.getProviderInfo(),
      mode: this.llm.isConfigured() ? 'llm_agent' : 'heuristic_fallback',
    };
  }

  /**
   * 1. Sync a GitHub Repository via GitHub MCP Server -> summarize -> save to Master Profile
   * Accepts either `{ owner, repo }` or `{ repoUrl }` plus optional candidate `username` for contributor filtering.
   */
  async syncGithubRepoToProfile(
    userId: string,
    payload: { owner?: string; repo?: string; repoUrl?: string; username?: string },
    onProgress?: ProgressCallback,
  ) {
    const parsedRepo = this.parseGithubOwnerRepo(payload);
    const steps: Array<{ step: string; detail: string; timestamp: string }> = [];
    const emit = (step: string, detail: string, data?: any) => {
      steps.push({ step, detail, timestamp: new Date().toISOString() });
      onProgress?.({ step, detail, data });
    };

    emit('mcp_connect', `Kết nối GitHub MCP Server để đọc kho mã nguồn ${parsedRepo.owner}/${parsedRepo.repo}...`);
    const report = await this.githubMcp.inspectRepository(
      userId,
      parsedRepo.owner,
      parsedRepo.repo,
      payload.username,
    );
    emit(
      'mcp_inspected',
      `Đã thực thi ${report.toolCallsExecuted.length} MCP tool calls (${report.rootFiles.length} file/thư mục gốc, ${report.contributorCommits.length || report.recentCommits.length} commits).`,
      { toolCallsExecuted: report.toolCallsExecuted },
    );

    emit('analyze_repo', 'Phân tích kiến trúc, tech stack và đóng góp nổi bật...');
    const projectEntry = await this.synthesizeProjectFromRepo(report);

    emit('save_profile', 'Lưu dự án và kỹ năng mới vào Master Profile (Content Vault)...');
    const { entry } = await this.profilesService.upsertCollectionEntry(userId, 'projects', {
      source: 'github_mcp',
      sourceRef: `${parsedRepo.owner}/${parsedRepo.repo}`,
      tags: projectEntry.tags,
      fields: {
        name: projectEntry.name,
        techStack: projectEntry.techStack,
        period: projectEntry.period,
        repoUrl: `https://github.com/${parsedRepo.owner}/${parsedRepo.repo}`,
        bullets: projectEntry.bullets,
      },
    });

    // Also add detected skills into skills collection
    for (const skill of projectEntry.tags.slice(0, 10)) {
      await this.profilesService.upsertCollectionEntry(userId, 'skills', {
        source: 'github_mcp',
        sourceRef: `skill:${skill.toLowerCase()}`,
        tags: ['github'],
        fields: { name: skill },
      });
    }

    await this.sessionModel.create({
      ownerId: new Types.ObjectId(userId),
      mode: 'github_sync',
      prompt: `${parsedRepo.owner}/${parsedRepo.repo}`,
      steps,
      resultSummary: { entryId: entry.id, techStack: projectEntry.techStack },
    });

    emit('done', 'Đồng bộ dự án từ GitHub MCP hoàn tất!', { entry, report });
    return { entry, report, steps };
  }

  private parseGithubOwnerRepo(payload: { owner?: string; repo?: string; repoUrl?: string }): {
    owner: string;
    repo: string;
  } {
    if (payload.owner?.trim() && payload.repo?.trim()) {
      return {
        owner: payload.owner.trim(),
        repo: payload.repo.trim().replace(/\.git$/i, ''),
      };
    }
    const raw = (payload.repoUrl || '').trim();
    const cleaned = raw
      .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, '');
    const [owner, repo] = cleaned.split('/');
    if (!owner || !repo) {
      throw new Error('Link repo GitHub không hợp lệ. Vui lòng nhập dạng https://github.com/owner/repo hoặc owner/repo.');
    }
    return { owner, repo };
  }

  private async synthesizeProjectFromRepo(report: RepoInspectionReport): Promise<{
    name: string;
    techStack: string;
    period: string;
    tags: string[];
    bullets: string[];
  }> {
    if (this.llm.isConfigured()) {
      try {
        const result = await this.llm.completeJson<{
          name: string;
          techStack: string;
          period: string;
          tags: string[];
          bullets: string[];
        }>(
          `You are a Senior Technical Recruiter & Staff Engineer. Analyze a GitHub repository inspected via MCP and output strictly valid JSON:
{
  "name": "Clean Project Name",
  "techStack": "Tech1 · Tech2 · Tech3",
  "period": "YYYY",
  "tags": ["skill1", "skill2"],
  "bullets": ["STAR/XYZ bullet 1 in Vietnamese", "bullet 2", "bullet 3"]
}
Only state technologies actually present in the repository files/manifests/README. Never fabricate technologies.
If contributorCommits (commits authored by the candidate's GitHub username) are provided, prioritize highlighting the candidate's concrete personal contributions.`,
          JSON.stringify({
            repo: `${report.owner}/${report.repo}`,
            contributorUsername: report.contributorUsername || undefined,
            contributorCommits: report.contributorCommits,
            rootFiles: report.rootFiles,
            manifests: report.manifests,
            readme: report.readme.slice(0, 4000),
            recentCommits: report.recentCommits,
          }),
        );
        if (result?.name && Array.isArray(result.bullets)) {
          return result;
        }
      } catch (err) {
        this.logger.warn(`LLM repo synthesis failed, using heuristic: ${(err as Error).message}`);
      }
    }

    // Deterministic Heuristic Fallback
    const detectedTech = this.extractTechFromManifests(report);
    const year = report.recentCommits[0]?.slice(0, 4) || String(new Date().getFullYear());
    const bullets: string[] = [];
    if (report.readme) {
      const firstLine = report.readme
        .split('\n')
        .map((l) => l.replace(/^#+\s*/, '').trim())
        .find((l) => l.length > 20 && !l.startsWith('![') && !l.startsWith('http'));
      if (firstLine) {
        bullets.push(`Phát triển và vận hành ${report.repo}: ${firstLine.slice(0, 150)}`);
      }
    }
    if (detectedTech.length > 0) {
      bullets.push(
        `Thiết kế kiến trúc ứng dụng sử dụng ${detectedTech.slice(0, 6).join(', ')} với cấu trúc module hóa rõ ràng.`,
      );
    }
    const focusCommits =
      report.contributorCommits.length > 0 ? report.contributorCommits : report.recentCommits;
    if (focusCommits.length > 0) {
      bullets.push(
        `Đóng góp trực tiếp các tính năng chính (${focusCommits.slice(0, 2).join('; ')}).`,
      );
    }
    if (bullets.length === 0) {
      bullets.push(`Xây dựng dự án ${report.owner}/${report.repo} được trích xuất trực tiếp từ GitHub MCP.`);
    }

    return {
      name: report.repo.replace(/[-_]+/g, ' '),
      techStack: detectedTech.length > 0 ? detectedTech.slice(0, 6).join(' · ') : 'GitHub Project',
      period: year,
      tags: detectedTech.length > 0 ? detectedTech : [report.repo],
      bullets,
    };
  }

  private extractTechFromManifests(report: RepoInspectionReport): string[] {
    const found = new Set<string>();
    const combined = `${report.readme}\n${JSON.stringify(report.manifests)}`.toLowerCase();
    const known = [
      ['typescript', 'TypeScript'],
      ['react', 'React'],
      ['next', 'Next.js'],
      ['@nestjs', 'NestJS'],
      ['express', 'Express'],
      ['mongoose', 'MongoDB'],
      ['mongodb', 'MongoDB'],
      ['prisma', 'Prisma'],
      ['postgres', 'PostgreSQL'],
      ['tailwind', 'Tailwind CSS'],
      ['playwright', 'Playwright'],
      ['zustand', 'Zustand'],
      ['redis', 'Redis'],
      ['graphql', 'GraphQL'],
      ['docker', 'Docker'],
      ['python', 'Python'],
      ['fastapi', 'FastAPI'],
      ['spring', 'Spring Boot'],
      ['vue', 'Vue.js'],
      ['@modelcontextprotocol', 'MCP'],
      ['openai', 'AI Agents'],
    ];
    for (const [needle, label] of known) {
      if (combined.includes(needle)) found.add(label);
    }
    return Array.from(found);
  }

  /**
   * 2. Full Agentic Pipeline: JD + Master Profile + optional GitHub MCP repos -> Tailored CV Document
   */
  async generateCvFromJd(
    userId: string,
    payload: {
      jobTitle?: string;
      company?: string;
      jdText: string;
      templateSlug?: string;
      language?: 'vi' | 'en';
      githubRepos?: Array<{ owner: string; repo: string }>;
      additionalNotes?: string;
    },
    onProgress?: ProgressCallback,
    signal?: AbortSignal,
  ) {
    const steps: Array<{ step: string; detail: string; timestamp: string }> = [];
    const emit = (step: string, detail: string, data?: any) => {
      steps.push({ step, detail, timestamp: new Date().toISOString() });
      onProgress?.({ step, detail, data });
    };

    // Step 1: Optional GitHub MCP repo scan
    const scannedRepos: Array<{ repo: string; summary: any }> = [];
    if (payload.githubRepos && payload.githubRepos.length > 0) {
      for (const r of payload.githubRepos) {
        try {
          emit('github_mcp', `Đang đọc repo ${r.owner}/${r.repo} qua GitHub MCP Server...`);
          const synced = await this.syncGithubRepoToProfile(userId, r);
          scannedRepos.push({ repo: `${r.owner}/${r.repo}`, summary: synced.entry });
        } catch (err) {
          emit(
            'github_mcp_warn',
            `Không thể đọc repo ${r.owner}/${r.repo} (${(err as Error).message}), tiếp tục với dữ liệu hiện có.`,
          );
        }
      }
    }

    // Step 2: Load Master Profile
    emit('load_profile', 'Đọc kho dữ liệu Master Profile (Headless Content Vault)...');
    const profile = await this.profilesService.getOrCreate(userId);
    const baseDataStore = this.profilesService.toCvDataStore(profile);

    // Step 3: Analyze JD & Tailor Content
    if (signal?.aborted) throw new Error('Request aborted by client');
    emit('analyze_jd', 'Phân tích mô tả công việc (JD), trích xuất từ khóa ATS và tối ưu nội dung...');
    const tailored = await this.tailorDataStoreForJd(
      baseDataStore,
      payload.jdText,
      payload.jobTitle,
      payload.company,
      payload.language || 'vi',
      payload.additionalNotes,
      signal,
    );
    if (signal?.aborted) throw new Error('Request aborted by client');

    // Step 4: Create CV Document in MongoDB using Free-form Blueprint
    emit('compose_canvas', 'Dựng cấu trúc Free-form Canvas A4 và liên kết DataStore...');
    const title =
      payload.jobTitle?.trim()
        ? `CV ${payload.jobTitle.trim()}${payload.company ? ` — ${payload.company.trim()}` : ''}`
        : `CV AI Tailored (${new Date().toLocaleDateString('vi-VN')})`;

    const cv = await this.cvsService.create(userId, {
      title,
      templateSlug: payload.templateSlug || 'modern-sidebar',
      hydrateFromProfile: false,
      dataStoreOverride: tailored.dataStore,
      targetJob: {
        title: payload.jobTitle || tailored.inferredJobTitle || '',
        company: payload.company || '',
        rawJd: payload.jdText,
        extractedKeywords: tailored.extractedKeywords,
        matchedKeywords: tailored.matchedKeywords,
        missingKeywords: tailored.missingKeywords,
        atsScore: tailored.atsScore,
        notes: tailored.atsFeedback,
      },
    });

    await this.sessionModel.create({
      ownerId: new Types.ObjectId(userId),
      cvId: cv._id,
      mode: 'generate_cv',
      prompt: payload.jdText.slice(0, 1000),
      steps,
      resultSummary: {
        cvId: cv._id.toString(),
        atsScore: tailored.atsScore,
        scannedRepos: scannedRepos.map((s) => s.repo),
      },
    });

    emit('done', `Đã tạo CV hoàn chỉnh với điểm ATS ước tính ${tailored.atsScore}/100!`, {
      cvId: cv._id.toString(),
      atsScore: tailored.atsScore,
    });

    return {
      cv,
      atsReport: {
        score: tailored.atsScore,
        extractedKeywords: tailored.extractedKeywords,
        matchedKeywords: tailored.matchedKeywords,
        missingKeywords: tailored.missingKeywords,
        feedback: tailored.atsFeedback,
      },
      scannedRepos,
      steps,
      llmMode: this.llm.isConfigured() ? 'llm_agent' : 'heuristic_fallback',
    };
  }

  private async tailorDataStoreForJd(
    baseDataStore: Record<string, any>,
    jdText: string,
    jobTitle?: string,
    company?: string,
    language: 'vi' | 'en' = 'vi',
    additionalNotes?: string,
    signal?: AbortSignal,
  ) {
    if (this.llm.isConfigured()) {
      try {
        const res = await this.llm.completeJson<{
          inferredJobTitle: string;
          extractedKeywords: string[];
          matchedKeywords: string[];
          missingKeywords: string[];
          atsScore: number;
          atsFeedback: string;
          dataStore: Record<string, any>;
        }>(
          `You are an elite Career Coach and ATS Resume Architect.
Given a candidate's Master Profile dataStore and a Job Description (JD), tailor the candidate's CV dataStore to maximize relevance and ATS match while staying 100% truthful to the candidate's real background.
Language for generated copy: ${language === 'en' ? 'English' : 'Vietnamese'}.
Preserve sensitive fields format: { "value": "...", "sensitive": true, "maskMode": "partial"|"hide" }.
Return STRICT valid JSON with exact keys:
{
  "inferredJobTitle": "string",
  "extractedKeywords": ["string"],
  "matchedKeywords": ["string"],
  "missingKeywords": ["string"],
  "atsScore": 0-100,
  "atsFeedback": "short actionable feedback",
  "dataStore": {
    "basics": { "fullName", "headline", "summary", "location", "email", "phone", "github", "linkedin", "website" },
    "skills": ["prioritized skills matching JD first"],
    "languages": ["..."],
    "experiences": [{ "id", "role", "company", "period", "bullets": ["STAR bullets tailored to JD"] }],
    "projects": [{ "id", "name", "techStack", "period", "bullets": ["impact bullets tailored to JD"] }],
    "educations": [{ "id", "degree", "school", "period", "details" }]
  }
}`,
          JSON.stringify({
            jobTitle,
            company,
            jdText,
            additionalNotes,
            candidateMasterProfile: baseDataStore,
          }),
          signal,
        );

        if (res?.dataStore) {
          return {
            inferredJobTitle: res.inferredJobTitle || jobTitle || '',
            extractedKeywords: res.extractedKeywords || [],
            matchedKeywords: res.matchedKeywords || [],
            missingKeywords: res.missingKeywords || [],
            atsScore: typeof res.atsScore === 'number' ? res.atsScore : 80,
            atsFeedback: res.atsFeedback || '',
            dataStore: {
              ...baseDataStore,
              ...res.dataStore,
              basics: { ...(baseDataStore.basics || {}), ...(res.dataStore.basics || {}) },
            },
          };
        }
      } catch (err) {
        this.logger.warn(`LLM tailor failed, using heuristic fallback: ${(err as Error).message}`);
      }
    }

    // Heuristic ATS Matcher fallback when LLM_API_KEY is not configured yet
    const techDictionary = [
      'TypeScript', 'JavaScript', 'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'NestJS',
      'Express', 'MongoDB', 'PostgreSQL', 'MySQL', 'Redis', 'Docker', 'Kubernetes', 'AWS',
      'GCP', 'GraphQL', 'REST', 'Microservices', 'CI/CD', 'Python', 'FastAPI', 'Java',
      'Spring Boot', 'Go', 'Playwright', 'Tailwind', 'Git', 'AI', 'LLM', 'MCP', 'JWT',
    ];
    const jdLower = jdText.toLowerCase();
    const extractedKeywords = techDictionary.filter((k) => jdLower.includes(k.toLowerCase()));

    const profileStr = JSON.stringify(baseDataStore).toLowerCase();
    const matchedKeywords = extractedKeywords.filter((k) => profileStr.includes(k.toLowerCase()));
    const missingKeywords = extractedKeywords.filter((k) => !profileStr.includes(k.toLowerCase()));

    const atsScore =
      extractedKeywords.length > 0
        ? Math.min(96, Math.round(45 + (matchedKeywords.length / extractedKeywords.length) * 51))
        : 78;

    const existingSkills: string[] = Array.isArray(baseDataStore.skills) ? baseDataStore.skills : [];
    const prioritizedSkills = Array.from(new Set([...matchedKeywords, ...existingSkills]));

    const updatedBasics = {
      ...(baseDataStore.basics || {}),
      headline: jobTitle
        ? `${jobTitle}${matchedKeywords.length ? ` (${matchedKeywords.slice(0, 4).join(' · ')})` : ''}`
        : baseDataStore.basics?.headline || 'Software Engineer',
      summary:
        baseDataStore.basics?.summary ||
        `Ứng viên phù hợp cho vị trí ${jobTitle || 'Software Engineer'} với thế mạnh về ${prioritizedSkills.slice(0, 5).join(', ')}.`,
    };

    return {
      inferredJobTitle: jobTitle || 'Software Engineer',
      extractedKeywords,
      matchedKeywords,
      missingKeywords,
      atsScore,
      atsFeedback:
        'Chế độ Heuristic (chưa cấu hình LLM_API_KEY trong apps/api/.env). Thêm LLM_API_KEY để bật AI viết lại bullet points chuyên sâu theo chuẩn STAR.',
      dataStore: {
        ...baseDataStore,
        basics: updatedBasics,
        skills: prioritizedSkills.length > 0 ? prioritizedSkills : ['TypeScript', 'React', 'NestJS', 'MongoDB'],
      },
    };
  }

  private getCachedLayoutOutline(doc: any): { outline: LayoutOutline; cached: boolean } {
    const cacheKey = `${doc._id.toString()}:v${doc.version}`;
    const existing = this.outlineCache.get(cacheKey);
    if (existing) {
      return { outline: existing, cached: true };
    }
    const outline = buildLayoutOutline({
      theme: doc.theme,
      pages: doc.pages,
      nodes: doc.nodes,
    });
    // Keep cache bounded
    if (this.outlineCache.size > 100) {
      const oldestKey = this.outlineCache.keys().next().value;
      if (oldestKey) this.outlineCache.delete(oldestKey);
    }
    this.outlineCache.set(cacheKey, outline);
    return { outline, cached: false };
  }

  private classifyCopilotScope(
    instruction: string,
    selectedNodeId?: string,
  ): 'theme' | 'content' | 'layout' {
    const lower = instruction.toLowerCase();
    const themeKeywords = ['màu', 'color', 'theme', 'font', 'phông chữ', 'tông', 'palette', 'emerald', 'indigo'];
    const layoutKeywords = [
      'vị trí', 'kéo', 'di chuyển', 'kích thước', 'rộng', 'cao', 'cỡ chữ', 'căn lề',
      'thêm khối', 'xóa khối', 'bố cục', 'layout', 'cột', 'padding', 'gap', 'move', 'resize',
    ];
    const contentKeywords = [
      'viết lại', 'rút gọn', 'tóm tắt', 'dịch', 'kinh nghiệm', 'dự án', 'kỹ năng',
      'giới thiệu', 'summary', 'bullet', 'tiếng anh', 'tiếng việt', 'nội dung', 'sửa chữ',
    ];

    const hasTheme = themeKeywords.some((k) => lower.includes(k));
    const hasLayout = layoutKeywords.some((k) => lower.includes(k));
    const hasContent = contentKeywords.some((k) => lower.includes(k));

    if (hasTheme && !hasLayout && !hasContent) return 'theme';
    if (hasContent && !hasLayout) return 'content';
    if (selectedNodeId || hasLayout) return 'layout';
    return 'content';
  }

  private detectRequestedBlueprint(instruction: string): LayoutBlueprintId | null {
    const lower = instruction.toLowerCase();
    const wantsTwoCol =
      lower.includes('2 cột') ||
      lower.includes('hai cột') ||
      lower.includes('two column') ||
      lower.includes('2-column') ||
      lower.includes('sidebar');
    const wantsOneCol =
      lower.includes('1 cột') ||
      lower.includes('một cột') ||
      lower.includes('single column') ||
      lower.includes('1-column');

    if (wantsTwoCol) {
      if (
        lower.includes('sáng') ||
        lower.includes('cân bằng') ||
        lower.includes('balanced') ||
        lower.includes('ats') ||
        lower.includes('header trên')
      ) {
        return 'two-column-balanced';
      }
      return 'two-column-sidebar';
    }
    if (wantsOneCol) {
      return 'single-column-ats';
    }
    return null;
  }

  /**
   * 3. Interactive Canvas Co-pilot:
   * - Uses token-efficient Layout Outline (cached by cvId:version) + Scoped Context
   * - Enforces design-system-driven layout blueprints for whole-page restructuring
   * - Runs Layout Sanity Guard before returning proposals so AI can never produce broken narrow/duplicate columns
   * - Supports real AbortSignal cancellation when client clicks Stop or sends a new prompt
   */
  async copilotEditCanvas(
    userId: string,
    cvId: string,
    payload: {
      instruction: string;
      selectedNodeId?: string;
      autoApply?: boolean;
    },
    signal?: AbortSignal,
  ) {
    const doc = await this.cvsService.getByIdForOwner(userId, cvId);
    const scope = this.classifyCopilotScope(payload.instruction, payload.selectedNodeId);
    const { outline, cached: outlineCached } = this.getCachedLayoutOutline(doc);
    const requestedBlueprint = this.detectRequestedBlueprint(payload.instruction);

    const steps: Array<{ step: string; detail: string; timestamp: string }> = [
      {
        step: 'scoped_context',
        detail: `Scope="${scope}" · Layout Outline (${outline.nodes.length} nodes, cached=${outlineCached}).`,
        timestamp: new Date().toISOString(),
      },
    ];

    let explanation = '';
    let operations: PatchOperation[] = [];

    if (this.llm.isConfigured()) {
      const promptContext: Record<string, any> = {
        instruction: payload.instruction,
        scope,
        currentTemplateSlug: doc.templateSlug,
        selectedNodeId: payload.selectedNodeId || null,
      };

      if (scope === 'theme') {
        promptContext.theme = doc.theme;
      } else if (scope === 'content') {
        promptContext.layoutOutline = outline;
        promptContext.dataStore = doc.dataStore;
      } else {
        promptContext.layoutOutline = outline;
        promptContext.scopedNodes = collectScopedNodeDetails(doc.nodes || {}, payload.selectedNodeId);
        promptContext.themeColors = doc.theme?.tokens?.colors || {};
        promptContext.dataStoreKeys = Object.keys(doc.dataStore || {});
      }

      const llmRes = await this.llm.completeJson<{
        explanation: string;
        operations: unknown[];
      }>(
        `You are an expert CV Designer & AI Canvas Co-pilot for ModuCV (A4 794x1123px).
You receive a token-efficient scoped view of the CV (layoutOutline map + only the relevant slice).
Return STRICT JSON:
{
  "explanation": "Brief natural Vietnamese explanation of design/content changes made (NEVER include raw internal keys or technical IDs like basics.summary, dataStore, nodeId, col_main, or English field names in parentheses)",
  "operations": [
    // Valid PatchOperation objects ONLY:
    // 1. WHOLE-PAGE LAYOUT RESTRUCTURE (ALWAYS USE THIS for 1-column <-> 2-column / sidebar / redesign requests!):
    //    { "op": "apply_layout_blueprint", "blueprint": "two-column-sidebar" | "two-column-balanced" | "single-column-ats", "keepCurrentColors"?: boolean, "palette"?: { "primary"?: "#...", "accent"?: "#..." } }
    //    - "two-column-sidebar": Dark navy/primary left sidebar (256px: Name, Contact, Skills, Languages) + crisp white right column (480px: Summary, Experience, Projects, Education).
    //    - "two-column-balanced": Full-width top Header + clean 2-column body (34% light tinted left column: Contact, Skills, Education, Languages; 66% right column: Summary, Experience, Projects).
    //    - "single-column-ats": Classic 1-column international ATS layout.
    //    Applying a blueprint automatically preserves 100% of dataStore and produces balanced typography/margins!
    // 2. SAFE MOVE BETWEEN CONTAINERS:
    //    { "op": "reparent_node", "nodeId": "...", "targetParentId": "containerId" | null, "index"?: 0 }
    // 3. TARGETED EDITS:
    //    { "op": "update_node", "nodeId": "...", "patch": { "content"?, "props"?, "frame"? } }
    //    (For a Container holding 2-3 sub-columns, you may also set props: { "layoutStyle": "grid", "gridTemplate": "1fr 1fr" | "1fr 2fr" | "2fr 1fr" | "1fr 1fr 1fr" })
    //    { "op": "move_resize_node", "nodeId": "...", "frame": { "x"?, "y"?, "width"?, "height"? } }
    //    { "op": "add_node", "node": { "id", "pageId", "parentId": null, "name", "type", "layoutMode": "absolute", "frame": { "x", "y", "width", "height", "rotation": 0, "zIndex": 12 }, "props": {}, "content": "...", "childrenIds": [] } }
    //    { "op": "delete_node", "nodeId": "..." }
    //    { "op": "update_data_store", "path": "basics.summary", "value": "..." }
    //    { "op": "update_theme", "tokens": { "colors": { "primary": "#...", "accent": "#..." } } }
  ]
}

CRITICAL DESIGN RULES (NEVER VIOLATE):
1. When the user asks to convert the CV to 2 columns, 1 column, add a sidebar, or redesign overall page layout, ALWAYS emit "apply_layout_blueprint" (optionally combined with "update_theme" or "update_data_store").
2. NEVER change a root container holding 4+ sections (like ats_flow_root) to direction: "row" — that squeezes sections into unreadable 100px columns!
3. NEVER put existing node IDs inside a new add_node's childrenIds without reparent_node — use reparent_node to move existing sections cleanly.
4. Keep A4 typography readable (minimum 230px width for any text column, max 3 items in any horizontal row).
Available component types: ${Object.keys(COMPONENT_REGISTRY).join(', ')}.`,
        JSON.stringify(promptContext),
        signal,
      );

      explanation = llmRes.explanation || 'Đã tạo đề xuất chỉnh sửa từ Trợ lý AI.';
      operations = z.array(PatchOperationSchema).parse(llmRes.operations || []);

      // Layout Sanity Guard: verify the patched document before returning to user
      if (operations.length > 0) {
        const currentDocState: CvDocumentState = {
          title: doc.title,
          slug: doc.slug,
          visibility: doc.visibility,
          hideSensitiveOnPublic: doc.hideSensitiveOnPublic,
          templateSlug: doc.templateSlug,
          theme: doc.theme as any,
          dataStore: doc.dataStore,
          pages: doc.pages as any,
          nodes: doc.nodes as any,
        };
        const preview = applyPatchOperations(currentDocState, operations);
        const sanity = validateLayoutSanity(preview);

        if (!sanity.valid) {
          this.logger.warn(
            `Layout sanity guard caught broken AI proposal: ${sanity.issues.map((i) => i.message).join(' | ')}`,
          );
          if (requestedBlueprint) {
            const safeColorOps = operations.filter(
              (op) => op.op === 'update_theme' || op.op === 'update_data_store',
            );
            operations = [
              { op: 'apply_layout_blueprint', blueprint: requestedBlueprint, keepCurrentColors: false },
              ...safeColorOps,
            ];
            explanation =
              requestedBlueprint === 'single-column-ats'
                ? 'Đã chuyển đổi CV sang bố cục 1 cột chuẩn ATS cân đối, giữ nguyên toàn bộ dữ liệu hồ sơ của bạn.'
                : requestedBlueprint === 'two-column-balanced'
                  ? 'Đã thiết kế lại CV thành bố cục 2 cột sáng cân đối (Header trên, 34% trái / 66% phải), giữ nguyên toàn bộ dữ liệu của bạn.'
                  : 'Đã thiết kế lại CV thành bố cục 2 cột Sidebar chuyên nghiệp (cột trái thông tin & kỹ năng, cột phải kinh nghiệm & dự án), giữ nguyên toàn bộ dữ liệu của bạn.';
          } else {
            // Strip offending direction:row / duplicate structural mutations
            operations = operations.filter(
              (op) =>
                !(
                  op.op === 'update_node' &&
                  op.patch.props?.direction === 'row' &&
                  (doc.nodes[op.nodeId]?.childrenIds?.length || 0) > 3
                ),
            );
          }
        }
      }
    } else {
      // Deterministic heuristic Co-pilot for instant local testing without API key
      const lower = payload.instruction.toLowerCase();
      if (requestedBlueprint) {
        operations = [{ op: 'apply_layout_blueprint', blueprint: requestedBlueprint }];
        explanation =
          requestedBlueprint === 'single-column-ats'
            ? 'Chuyển sang bố cục 1 cột chuẩn ATS (giữ nguyên toàn bộ dữ liệu).'
            : requestedBlueprint === 'two-column-balanced'
              ? 'Chuyển sang bố cục 2 cột cân bằng sáng hiện đại (34% / 66%, giữ nguyên toàn bộ dữ liệu).'
              : 'Chuyển sang bố cục 2 cột Sidebar chuyên nghiệp (giữ nguyên toàn bộ dữ liệu).';
      } else if (lower.includes('xanh') || lower.includes('emerald') || lower.includes('green')) {
        explanation = 'Đổi bảng màu chủ đạo sang tông Xanh Ngọc chuyên nghiệp.';
        operations = [
          {
            op: 'update_theme',
            tokens: { colors: { primary: '#064E3B', accent: '#059669' } },
          },
        ];
      } else if (lower.includes('tím') || lower.includes('purple') || lower.includes('indigo')) {
        explanation = 'Đổi bảng màu chủ đạo sang tông Xanh Indigo hiện đại.';
        operations = [
          {
            op: 'update_theme',
            tokens: { colors: { primary: '#1E1B4B', accent: '#6366F1' } },
          },
        ];
      } else if (payload.selectedNodeId && doc.nodes[payload.selectedNodeId]) {
        const node = doc.nodes[payload.selectedNodeId];
        explanation = `Cập nhật định dạng cho khối "${node.name}" (chưa cấu hình LLM_API_KEY trong apps/api/.env).`;
        operations = [
          {
            op: 'update_node',
            nodeId: payload.selectedNodeId,
            patch: {
              props: { ...(node.props || {}), fontWeight: 700 },
            },
          },
        ];
      } else {
        explanation =
          'Chưa cấu hình LLM_API_KEY trong apps/api/.env. Bạn có thể thử lệnh đổi bố cục ("chuyển sang 2 cột", "2 cột sáng cân bằng", "1 cột ATS") hoặc đổi màu ("xanh ngọc", "indigo").';
        operations = [];
      }
    }

    let updatedDoc: any = null;
    if (payload.autoApply && operations.length > 0) {
      updatedDoc = await this.cvsService.applyPatches(
        userId,
        cvId,
        operations,
        `Co-pilot: ${payload.instruction.slice(0, 60)}`,
      );
    }

    await this.sessionModel.create({
      ownerId: new Types.ObjectId(userId),
      cvId: doc._id,
      mode: 'copilot_edit',
      prompt: payload.instruction,
      steps,
      resultSummary: {
        operationsCount: operations.length,
        autoApplied: Boolean(payload.autoApply),
        contextScope: scope,
        outlineCached,
      },
    });

    return {
      explanation,
      operations,
      applied: Boolean(payload.autoApply && operations.length > 0),
      cv: updatedDoc,
      llmMode: this.llm.isConfigured() ? 'llm_agent' : 'heuristic_fallback',
    };
  }
}
