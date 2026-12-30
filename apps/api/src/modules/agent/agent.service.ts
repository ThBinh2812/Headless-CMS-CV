import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { AIMessage, HumanMessage } from '@langchain/core/messages';
import { createReactAgent } from '@langchain/langgraph/prebuilt';
import {
  buildLayoutOutline,
  CvDocumentState,
  LayoutBlueprintId,
  PatchOperation,
} from '@cv-cms/shared';
import { Model, Types } from 'mongoose';
import { CvsService } from '../cvs/cvs.service';
import { ProfilesService } from '../profiles/profiles.service';
import {
  PlaywrightReaderService,
  RepoInspectionReport,
} from '../web-reader/playwright-reader.service';
import {
  CopilotEditDto,
  GenerateCvDto,
  ProgressCallback,
  SyncGithubRepoDto,
} from './dto/agent.dto';
import { CANVAS_AGENT_SYSTEM_PROMPT } from './prompts/canvas-agent.prompt';
import { AgentSession, AgentSessionDoc } from './schemas/agent-session.schema';
import { LangChainLlmService } from './services/langchain-llm.service';
import {
  buildDefaultVersionSummary,
  CanvasAgentProposal,
  CanvasAgentSavedResult,
  createCanvasAgentTools,
} from './tools/canvas-agent.tools';

@Injectable()
export class AgentService {
  private readonly logger = new Logger(AgentService.name);

  constructor(
    private readonly llm: LangChainLlmService,
    private readonly webReader: PlaywrightReaderService,
    private readonly profilesService: ProfilesService,
    private readonly cvsService: CvsService,
    @InjectModel(AgentSession.name)
    private readonly sessionModel: Model<AgentSessionDoc>,
  ) {}

  getAgentStatus() {
    return {
      llm: this.llm.getProviderInfo(),
      webReader: this.webReader.getStatus(),
      mode: this.llm.isConfigured() ? 'langchain_react_agent' : 'fallback_offline',
    };
  }

  /**
   * 1. Inspect a public GitHub Repository via Playwright -> summarize with LangChain -> save to Vault
   */
  async syncGithubRepoToProfile(
    userId: string,
    payload: SyncGithubRepoDto,
    onProgress?: ProgressCallback,
    signal?: AbortSignal,
  ) {
    const parsedRepo = this.webReader.parseGithubOwnerRepo(payload);
    const steps: Array<{ step: string; detail: string; timestamp: string }> = [];
    const emit = (step: string, detail: string, data?: any) => {
      steps.push({ step, detail, timestamp: new Date().toISOString() });
      onProgress?.({ step, detail, data });
    };

    emit(
      'playwright_open',
      `Mở trình duyệt Playwright đọc kho mã nguồn ${parsedRepo.owner}/${parsedRepo.repo}...`,
    );
    const report = await this.webReader.inspectGithubRepo(parsedRepo, payload.username, signal);

    emit(
      'playwright_done',
      `Đã thu thập xong dữ liệu repo (${report.rootFiles.length} mục gốc, ${Object.keys(report.manifests).length} file cấu hình, ${report.contributorCommits.length || report.recentCommits.length} commits).`,
      { stepsExecuted: report.stepsExecuted },
    );

    emit('langchain_synthesize', 'AI đang tổng hợp tech stack và gạch đầu dòng thành tích chuẩn CV...');
    const projectEntry = await this.synthesizeProjectFromRepo(report, signal);

    emit('save_profile', 'Lưu dự án và kỹ năng mới vào Hồ sơ gốc...');
    const { entry } = await this.profilesService.upsertCollectionEntry(userId, 'projects', {
      source: 'github_web',
      sourceRef: `${parsedRepo.owner}/${parsedRepo.repo}`,
      tags: projectEntry.tags,
      fields: {
        name: projectEntry.name,
        techStack: projectEntry.techStack,
        period: projectEntry.period,
        repoUrl: report.repoUrl,
        bullets: projectEntry.bullets,
      },
    });

    for (const skill of projectEntry.tags.slice(0, 10)) {
      await this.profilesService.upsertCollectionEntry(userId, 'skills', {
        source: 'github_web',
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
      resultSummary: {
        entryId: entry.id,
        techStack: projectEntry.techStack,
        engine: 'playwright+langchain',
      },
    });

    emit('done', 'Đồng bộ dự án từ GitHub hoàn tất!', { entry, report });
    return { entry, report, steps };
  }

  private async synthesizeProjectFromRepo(
    report: RepoInspectionReport,
    signal?: AbortSignal,
  ): Promise<{
    name: string;
    techStack: string;
    period: string;
    tags: string[];
    bullets: string[];
  }> {
    if (this.llm.isConfigured()) {
      try {
        const result = await this.llm.invokeJson<{
          name: string;
          techStack: string;
          period: string;
          tags: string[];
          bullets: string[];
        }>(
          `You are a Senior Technical Recruiter & Staff Engineer. Analyze the compressed GitHub repository report collected by Playwright and return STRICT valid JSON:
{
  "name": "Clean Project Name",
  "techStack": "Tech1 · Tech2 · Tech3",
  "period": "YYYY",
  "tags": ["skill1", "skill2"],
  "bullets": ["STAR/XYZ bullet 1 in Vietnamese", "bullet 2", "bullet 3"]
}
Only state technologies present in the manifests, topics, or README. Never fabricate tech stack.
If contributorCommits (commits authored by the candidate) are provided, focus bullets on the candidate's concrete contributions.`,
          JSON.stringify({
            repo: `${report.owner}/${report.repo}`,
            about: report.about,
            topics: report.topics,
            contributorUsername: report.contributorUsername || undefined,
            contributorCommits: report.contributorCommits,
            rootFiles: report.rootFiles,
            manifests: report.manifests,
            readme: report.readme,
            recentCommits: report.recentCommits,
          }),
          signal,
        );
        if (result?.name && Array.isArray(result.bullets)) {
          return result;
        }
      } catch (err) {
        this.logger.warn(`LangChain repo synthesis failed, using fallback: ${(err as Error).message}`);
      }
    }

    const detectedTech = this.extractTechFromReport(report);
    const year = String(new Date().getFullYear());
    const bullets: string[] = [];
    if (report.about) {
      bullets.push(`Phát triển và vận hành ${report.repo}: ${report.about.slice(0, 160)}`);
    } else if (report.readme) {
      const firstLine = report.readme
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l.length > 20);
      if (firstLine) {
        bullets.push(`Xây dựng ${report.repo}: ${firstLine.slice(0, 160)}`);
      }
    }
    if (detectedTech.length > 0) {
      bullets.push(`Triển khai hệ thống sử dụng ${detectedTech.slice(0, 6).join(', ')}.`);
    }
    const focusCommits =
      report.contributorCommits.length > 0 ? report.contributorCommits : report.recentCommits;
    if (focusCommits.length > 0) {
      bullets.push(`Đóng góp trực tiếp các tính năng: ${focusCommits.slice(0, 2).join('; ')}.`);
    }
    if (bullets.length === 0) {
      bullets.push(`Xây dựng và phát triển dự án ${report.owner}/${report.repo}.`);
    }

    return {
      name: report.repo.replace(/[-_]+/g, ' '),
      techStack: detectedTech.length > 0 ? detectedTech.slice(0, 6).join(' · ') : 'GitHub Project',
      period: year,
      tags: detectedTech.length > 0 ? detectedTech : [report.repo],
      bullets,
    };
  }

  private extractTechFromReport(report: RepoInspectionReport): string[] {
    const found = new Set<string>(report.topics.slice(0, 5));
    const combined = `${report.about}\n${report.readme}\n${JSON.stringify(report.manifests)}`.toLowerCase();
    const known: Array<[string, string]> = [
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
      ['langchain', 'LangChain'],
      ['redis', 'Redis'],
      ['graphql', 'GraphQL'],
      ['docker', 'Docker'],
      ['python', 'Python'],
      ['fastapi', 'FastAPI'],
      ['spring', 'Spring Boot'],
      ['vue', 'Vue.js'],
    ];
    for (const [needle, label] of known) {
      if (combined.includes(needle)) found.add(label);
    }
    return Array.from(found).slice(0, 10);
  }

  /**
   * 2. JD-to-CV Pipeline (supports JD URL via Playwright OR pasted JD text + optional GitHub repos)
   */
  async generateCvFromJd(
    userId: string,
    payload: GenerateCvDto,
    onProgress?: ProgressCallback,
    signal?: AbortSignal,
  ) {
    const steps: Array<{ step: string; detail: string; timestamp: string }> = [];
    const emit = (step: string, detail: string, data?: any) => {
      steps.push({ step, detail, timestamp: new Date().toISOString() });
      onProgress?.({ step, detail, data });
    };

    let effectiveJdText = (payload.jdText || '').trim();
    if (!effectiveJdText && payload.jdUrl?.trim()) {
      emit('read_jd_url', `Đang mở trình duyệt Playwright đọc nội dung JD từ ${payload.jdUrl.trim()}...`);
      const page = await this.webReader.readWebPage(payload.jdUrl.trim(), signal);
      effectiveJdText = `${page.title}\n\n${page.text}`;
      emit('read_jd_done', `Đã trích xuất nội dung JD (${page.charCount} ký tự sạch).`);
    }

    if (!effectiveJdText) {
      throw new Error('Vui lòng nhập nội dung mô tả công việc (JD) hoặc đường dẫn trang tuyển dụng.');
    }

    const scannedRepos: Array<{ repo: string; summary: any }> = [];
    if (payload.githubRepos && payload.githubRepos.length > 0) {
      for (const r of payload.githubRepos) {
        if (signal?.aborted) throw new Error('Request aborted by client');
        try {
          emit('github_scan', `Đang đọc repo ${r.owner}/${r.repo} qua Playwright...`);
          const synced = await this.syncGithubRepoToProfile(userId, r, undefined, signal);
          scannedRepos.push({ repo: `${r.owner}/${r.repo}`, summary: synced.entry });
        } catch (err) {
          emit(
            'github_scan_warn',
            `Không thể đọc repo ${r.owner}/${r.repo} (${(err as Error).message}), tiếp tục với dữ liệu hiện có.`,
          );
        }
      }
    }

    emit('load_profile', 'Đọc Hồ sơ gốc từ cơ sở dữ liệu...');
    const profile = await this.profilesService.getOrCreate(userId);
    const baseDataStore = this.profilesService.toCvDataStore(profile);

    const emptyInProfile: string[] = (['experiences', 'projects', 'educations'] as const).filter(
      (k) => !Array.isArray(baseDataStore[k]) || baseDataStore[k].length === 0,
    );

    if (signal?.aborted) throw new Error('Request aborted by client');
    emit('analyze_jd', 'LangChain AI đang phân tích JD, chấm điểm ATS và tối ưu nội dung CV...');
    const tailored = await this.tailorDataStoreForJd(
      baseDataStore,
      emptyInProfile,
      effectiveJdText,
      payload.jobTitle,
      payload.company,
      payload.language || 'vi',
      payload.additionalNotes,
      signal,
    );
    if (signal?.aborted) throw new Error('Request aborted by client');

    emit('compose_canvas', 'Dựng trang CV A4 và liên kết dữ liệu...');
    const title = payload.jobTitle?.trim()
      ? `CV ${payload.jobTitle.trim()}${payload.company ? ` — ${payload.company.trim()}` : ''}`
      : `CV ${tailored.inferredJobTitle || 'Ứng tuyển'} (${new Date().toLocaleDateString('vi-VN')})`;

    const cv = await this.cvsService.create(userId, {
      title,
      templateSlug: payload.templateSlug || 'modern-sidebar',
      hydrateFromProfile: false,
      dataStoreOverride: {
        ...tailored.dataStore,
        _sampleCollections: tailored.sampleCollections,
      },
      targetJob: {
        title: payload.jobTitle || tailored.inferredJobTitle || '',
        company: payload.company || '',
        rawJd: effectiveJdText,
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
      prompt: effectiveJdText.slice(0, 1000),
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
      llmMode: this.llm.isConfigured() ? 'langchain_react_agent' : 'fallback_offline',
    };
  }

  private async tailorDataStoreForJd(
    baseDataStore: Record<string, any>,
    emptyInProfile: string[],
    jdText: string,
    jobTitle?: string,
    company?: string,
    language: 'vi' | 'en' = 'vi',
    additionalNotes?: string,
    signal?: AbortSignal,
  ) {
    if (this.llm.isConfigured()) {
      try {
        const res = await this.llm.invokeJson<{
          inferredJobTitle: string;
          extractedKeywords: string[];
          matchedKeywords: string[];
          missingKeywords: string[];
          atsScore: number;
          atsFeedback: string;
          dataStore: Record<string, any>;
        }>(
          `You are an elite Career Coach and ATS Resume Architect.
Given a candidate's Master Profile dataStore and a Job Description (JD), produce a tailored CV dataStore in ${language === 'en' ? 'English' : 'Vietnamese'}.
Rules:
1. For fields/collections that ALREADY exist in candidateMasterProfile, stay 100% truthful and tailor/prioritize phrasing for the JD.
2. For collections listed in emptyInProfile (missing from user's vault, e.g. Guest account), generate realistic, domain-accurate sample entries matching the JD so the CV is immediately complete for editing.
3. Preserve sensitive fields format: { "value": "...", "sensitive": true, "maskMode": "partial"|"hide" }.
Return STRICT valid JSON:
{
  "inferredJobTitle": "string",
  "extractedKeywords": ["string"],
  "matchedKeywords": ["string"],
  "missingKeywords": ["string"],
  "atsScore": 0-100,
  "atsFeedback": "short actionable feedback",
  "dataStore": {
    "basics": { "fullName", "headline", "summary", "location", "email", "phone", "github", "linkedin", "website" },
    "skills": ["prioritized skills"],
    "languages": ["..."],
    "experiences": [{ "id", "role", "company", "period", "bullets": ["STAR bullets"] }],
    "projects": [{ "id", "name", "techStack", "period", "bullets": ["impact bullets"] }],
    "educations": [{ "id", "degree", "school", "period", "details" }]
  }
}`,
          JSON.stringify({
            jobTitle,
            company,
            jdText: jdText.slice(0, 5000),
            additionalNotes,
            emptyInProfile,
            candidateMasterProfile: baseDataStore,
          }),
          signal,
        );

        if (res?.dataStore) {
          const sampleCollections = emptyInProfile.filter(
            (col) => Array.isArray(res.dataStore[col]) && res.dataStore[col].length > 0,
          );
          return {
            inferredJobTitle: res.inferredJobTitle || jobTitle || '',
            extractedKeywords: res.extractedKeywords || [],
            matchedKeywords: res.matchedKeywords || [],
            missingKeywords: res.missingKeywords || [],
            atsScore: typeof res.atsScore === 'number' ? res.atsScore : 82,
            atsFeedback: res.atsFeedback || '',
            sampleCollections,
            dataStore: {
              ...baseDataStore,
              ...res.dataStore,
              basics: { ...(baseDataStore.basics || {}), ...(res.dataStore.basics || {}) },
            },
          };
        }
      } catch (err) {
        this.logger.warn(`LangChain JD tailor failed, using fallback: ${(err as Error).message}`);
      }
    }

    const techDictionary = [
      'TypeScript', 'JavaScript', 'React', 'Next.js', 'Vue', 'Node.js', 'NestJS', 'Express',
      'MongoDB', 'PostgreSQL', 'MySQL', 'Redis', 'Docker', 'AWS', 'GraphQL', 'REST',
      'Python', 'FastAPI', 'Java', 'Spring Boot', 'Go', 'Playwright', 'Tailwind', 'LangChain',
    ];
    const jdLower = jdText.toLowerCase();
    const extractedKeywords = techDictionary.filter((k) => jdLower.includes(k.toLowerCase()));
    const profileStr = JSON.stringify(baseDataStore).toLowerCase();
    const matchedKeywords = extractedKeywords.filter((k) => profileStr.includes(k.toLowerCase()));
    const missingKeywords = extractedKeywords.filter((k) => !profileStr.includes(k.toLowerCase()));

    const atsScore =
      extractedKeywords.length > 0
        ? Math.min(95, Math.round(45 + (matchedKeywords.length / extractedKeywords.length) * 50))
        : 78;

    const existingSkills: string[] = Array.isArray(baseDataStore.skills) ? baseDataStore.skills : [];
    const prioritizedSkills = Array.from(new Set([...matchedKeywords, ...existingSkills]));

    return {
      inferredJobTitle: jobTitle || 'Software Engineer',
      extractedKeywords,
      matchedKeywords,
      missingKeywords,
      atsScore,
      atsFeedback:
        'Chưa cấu hình LLM_API_KEY trong apps/api/.env. Thêm API key để bật LangChain AI tối ưu nội dung chuyên sâu.',
      sampleCollections: emptyInProfile,
      dataStore: {
        ...baseDataStore,
        basics: {
          ...(baseDataStore.basics || {}),
          headline: jobTitle || baseDataStore.basics?.headline || 'Software Engineer',
        },
        skills:
          prioritizedSkills.length > 0
            ? prioritizedSkills
            : ['TypeScript', 'React', 'NestJS', 'MongoDB'],
      },
    };
  }

  /**
   * 3. Interactive Canvas LangChain ReAct Agent
   */
  async runCanvasAgent(
    userId: string,
    cvId: string,
    payload: CopilotEditDto,
    onProgress?: ProgressCallback,
    signal?: AbortSignal,
  ) {
    const dbDoc = await this.cvsService.getByIdForOwner(userId, cvId);

    const workingDoc: CvDocumentState = {
      title: payload.currentState?.title ?? dbDoc.title,
      slug: dbDoc.slug,
      visibility: dbDoc.visibility,
      hideSensitiveOnPublic: dbDoc.hideSensitiveOnPublic,
      templateSlug: payload.currentState?.templateSlug ?? dbDoc.templateSlug,
      theme: (payload.currentState?.theme ?? dbDoc.theme) as any,
      dataStore: payload.currentState?.dataStore ?? dbDoc.dataStore ?? {},
      pages: (payload.currentState?.pages ?? dbDoc.pages) as any,
      nodes: (payload.currentState?.nodes ?? dbDoc.nodes) as any,
    };

    const steps: Array<{ step: string; detail: string; timestamp: string }> = [];
    const emit = (step: string, detail: string, data?: any) => {
      steps.push({ step, detail, timestamp: new Date().toISOString() });
      onProgress?.({ step, detail, data });
    };

    let acceptedProposal: CanvasAgentProposal | null = null;
    let savedResult: CanvasAgentSavedResult | null = null;
    let finalExplanation = '';

    if (this.llm.isConfigured()) {
      emit('agent_start', 'Khởi chạy LangChain Agent phân tích yêu cầu...');

      const tools = createCanvasAgentTools({
        userId,
        cvId,
        workingDoc,
        selectedNodeId: payload.selectedNodeId,
        cvsService: this.cvsService,
        profilesService: this.profilesService,
        webReader: this.webReader,
        signal,
        onProgress: (step, detail) => emit(step, detail),
        onProposalAccepted: (proposal) => {
          acceptedProposal = proposal;
        },
        onSaved: (saved) => {
          savedResult = saved;
        },
      });

      const llm = this.llm.createChatModel({ temperature: 0.2 });
      const agent = createReactAgent({
        llm: llm as any,
        tools: tools as any,
        prompt: CANVAS_AGENT_SYSTEM_PROMPT,
      });

      const messages: Array<HumanMessage | AIMessage> = [];
      for (const h of (payload.history || []).slice(-6)) {
        if (!h.text?.trim()) continue;
        messages.push(
          h.role === 'user' ? new HumanMessage(h.text.trim()) : new AIMessage(h.text.trim()),
        );
      }

      const quickOutline = buildLayoutOutline(workingDoc);
      const contextHint = [
        `[Trạng thái hiện tại: ${quickOutline.isEmptyCanvas ? 'TRANG CV ĐANG TRỐNG (0 khối)' : `${quickOutline.nodeCount} khối trên ${quickOutline.pages.length} trang`}${payload.selectedNodeId ? `, đang chọn khối ID="${payload.selectedNodeId}"` : ''}]`,
        payload.instruction.trim(),
      ].join('\n');

      messages.push(new HumanMessage(contextHint));

      const stream = await agent.stream(
        { messages },
        {
          recursionLimit: 14,
          streamMode: 'updates',
          signal,
        },
      );

      for await (const chunk of stream) {
        if (signal?.aborted) {
          throw new Error('Request aborted by client');
        }
        const agentUpdate = (chunk as any)?.agent;
        if (agentUpdate?.messages?.length) {
          const lastMsg = agentUpdate.messages[agentUpdate.messages.length - 1];
          const text = this.llm.extractMessageText(lastMsg?.content);
          if (text) {
            finalExplanation = text;
          }
        }
      }

      if (
        !acceptedProposal &&
        !savedResult &&
        quickOutline.isEmptyCanvas &&
        this.looksLikeCreateCvRequest(payload.instruction)
      ) {
        emit('fallback_build', 'Dựng khung CV chuẩn từ Hồ sơ gốc kết hợp nội dung mẫu...');
        acceptedProposal = await this.buildFallbackEmptyCvProposal(userId, payload.instruction);
      }
    } else {
      emit('offline_mode', 'Chưa cấu hình LLM_API_KEY, đang chạy chế độ hỗ trợ cơ bản...');
      acceptedProposal = await this.runOfflineCopilotFallback(
        userId,
        workingDoc,
        payload.instruction,
        payload.selectedNodeId,
      );
    }

    const proposal = acceptedProposal as CanvasAgentProposal | null;
    const saved = savedResult as CanvasAgentSavedResult | null;
    const operations: PatchOperation[] = proposal?.operations || [];
    const versionSummary =
      proposal?.versionSummary ||
      (operations.length > 0 ? buildDefaultVersionSummary(operations) : undefined);

    const explanation =
      finalExplanation ||
      proposal?.explanation ||
      (saved ? `Đã lưu CV "${saved.title}" (phiên bản #${saved.version}).` : 'Đã hoàn tất.');

    let updatedDoc: any = null;
    if (payload.autoApply && operations.length > 0) {
      updatedDoc = await this.cvsService.applyPatches(
        userId,
        cvId,
        operations,
        versionSummary || `Trợ lý AI: ${payload.instruction.slice(0, 60)}`,
      );
    }

    await this.sessionModel.create({
      ownerId: new Types.ObjectId(userId),
      cvId: dbDoc._id,
      mode: 'copilot_edit',
      prompt: payload.instruction,
      steps,
      resultSummary: {
        engine: 'langchain_react_agent',
        operationsCount: operations.length,
        versionSummary,
        savedVersion: saved?.version,
        autoApplied: Boolean(payload.autoApply),
        sampleCollections: proposal?.sampleCollections || [],
      },
    });

    return {
      explanation,
      versionSummary,
      operations,
      steps,
      sampleCollections: proposal?.sampleCollections || [],
      saved,
      applied: Boolean(payload.autoApply && operations.length > 0),
      cv: updatedDoc,
      llmMode: this.llm.isConfigured() ? 'langchain_react_agent' : 'fallback_offline',
    };
  }

  private looksLikeCreateCvRequest(instruction: string): boolean {
    const lower = instruction.toLowerCase();
    return (
      lower.includes('tạo') ||
      lower.includes('viết') ||
      lower.includes('làm') ||
      lower.includes('dựng') ||
      lower.includes('create') ||
      lower.includes('build')
    );
  }

  private detectRequestedBlueprint(instruction: string): LayoutBlueprintId | null {
    const lower = instruction.toLowerCase();
    const wantsTwoCol =
      lower.includes('2 cột') ||
      lower.includes('hai cột') ||
      lower.includes('two column') ||
      lower.includes('sidebar');
    const wantsOneCol =
      lower.includes('1 cột') || lower.includes('một cột') || lower.includes('single column');

    if (wantsTwoCol) {
      if (lower.includes('sáng') || lower.includes('cân bằng') || lower.includes('balanced')) {
        return 'two-column-balanced';
      }
      return 'two-column-sidebar';
    }
    if (wantsOneCol) return 'single-column-ats';
    return null;
  }

  private async buildFallbackEmptyCvProposal(
    userId: string,
    instruction: string,
  ): Promise<CanvasAgentProposal> {
    const profile = await this.profilesService.getOrCreate(userId);
    const fromProfile = this.profilesService.toCvDataStore(profile);
    const blueprint = this.detectRequestedBlueprint(instruction) || 'two-column-sidebar';
    const sampleCollections: Array<'experiences' | 'projects' | 'educations'> = [];

    const ops: PatchOperation[] = [
      { op: 'apply_layout_blueprint', blueprint, keepCurrentColors: false },
    ];

    if (fromProfile.basics?.fullName) {
      ops.push({ op: 'update_data_store', path: 'basics', value: fromProfile.basics });
    }
    for (const col of ['experiences', 'projects', 'educations'] as const) {
      if (Array.isArray(fromProfile[col]) && fromProfile[col].length > 0) {
        ops.push({ op: 'update_data_store', path: col, value: fromProfile[col] });
      } else {
        sampleCollections.push(col);
      }
    }
    if (Array.isArray(fromProfile.skills) && fromProfile.skills.length > 0) {
      ops.push({ op: 'update_data_store', path: 'skills', value: fromProfile.skills });
    }
    if (sampleCollections.length > 0) {
      ops.push({
        op: 'update_data_store',
        path: '_sampleCollections',
        value: sampleCollections,
      });
    }

    return {
      explanation:
        'Đã dựng lại khung CV hoàn chỉnh bằng thông tin cá nhân hiện có trong Hồ sơ gốc và điền sẵn nội dung mẫu cho các mục còn trống.',
      versionSummary: 'Dựng khung CV mới từ Hồ sơ gốc kèm mẫu',
      operations: ops,
      sampleCollections,
    };
  }

  private async runOfflineCopilotFallback(
    userId: string,
    workingDoc: CvDocumentState,
    instruction: string,
    selectedNodeId?: string,
  ): Promise<CanvasAgentProposal> {
    const outline = buildLayoutOutline(workingDoc);
    if (outline.isEmptyCanvas || this.looksLikeCreateCvRequest(instruction)) {
      return this.buildFallbackEmptyCvProposal(userId, instruction);
    }

    const blueprint = this.detectRequestedBlueprint(instruction);
    if (blueprint) {
      return {
        explanation: 'Đã chuyển đổi sang bố cục mới và giữ nguyên toàn bộ nội dung hồ sơ của bạn.',
        versionSummary: buildDefaultVersionSummary([{ op: 'apply_layout_blueprint', blueprint }]),
        operations: [{ op: 'apply_layout_blueprint', blueprint }],
        sampleCollections: [],
      };
    }

    const lower = instruction.toLowerCase();
    if (lower.includes('xanh') || lower.includes('emerald') || lower.includes('green')) {
      return {
        explanation: 'Đã đổi bảng màu chủ đạo sang tông Xanh Ngọc chuyên nghiệp.',
        versionSummary: 'Đổi bảng màu chủ đạo sang Xanh Ngọc',
        operations: [
          { op: 'update_theme', tokens: { colors: { primary: '#064E3B', accent: '#059669' } } },
        ],
        sampleCollections: [],
      };
    }

    if (selectedNodeId && workingDoc.nodes[selectedNodeId]) {
      const node = workingDoc.nodes[selectedNodeId];
      return {
        explanation: `Đã cập nhật nhấn đậm cho khối "${node.name}".`,
        versionSummary: `Cập nhật định dạng khối ${node.name}`,
        operations: [
          {
            op: 'update_node',
            nodeId: selectedNodeId,
            patch: { props: { ...(node.props || {}), fontWeight: 700 } },
          },
        ],
        sampleCollections: [],
      };
    }

    return {
      explanation:
        'Chưa cấu hình LLM_API_KEY trong apps/api/.env để bật đầy đủ LangChain Agent.',
      versionSummary: '',
      operations: [],
      sampleCollections: [],
    };
  }
}
