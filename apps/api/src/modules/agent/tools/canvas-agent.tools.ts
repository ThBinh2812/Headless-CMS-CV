import { DynamicStructuredTool } from '@langchain/core/tools';
import {
  AiFabricatedItem,
  applyPatchOperations,
  buildLayoutOutline,
  CvDocumentState,
  detectFabricatedCvFields,
  getCareerIndustry,
  PatchOperation,
  PatchOperationSchema,
  validateLayoutSanity,
} from '@cv-cms/shared';
import { z } from 'zod';
import { CvsService } from '../../cvs/cvs.service';
import { ProfilesService } from '../../profiles/profiles.service';
import { PlaywrightReaderService } from '../../web-reader/playwright-reader.service';

export interface CanvasAgentProposal {
  explanation: string;
  versionSummary: string;
  operations: PatchOperation[];
  sampleCollections: string[];
  fabricatedFields: AiFabricatedItem[];
}

export interface CanvasAgentSavedResult {
  version: number;
  title: string;
  commitMessage: string;
}

export interface CanvasAgentToolContext {
  userId: string;
  cvId: string;
  workingDoc: CvDocumentState;
  selectedNodeId?: string;
  cvsService: CvsService;
  profilesService: ProfilesService;
  webReader: PlaywrightReaderService;
  signal?: AbortSignal;
  onProgress?: (step: string, detail: string) => void;
  onProposalAccepted: (proposal: CanvasAgentProposal) => void;
  onSaved?: (saved: CanvasAgentSavedResult) => void;
}

function summarizeBasicsAvailability(basics: Record<string, any> | undefined) {
  const b = basics || {};
  const available: Record<string, string> = {};
  const missing: string[] = [];

  const scalarKeys = ['fullName', 'headline', 'summary', 'location', 'github', 'linkedin', 'website'];
  for (const key of scalarKeys) {
    const val = typeof b[key] === 'string' ? b[key].trim() : '';
    if (val) available[key] = val;
    else missing.push(key);
  }

  for (const sensKey of ['email', 'phone']) {
    const raw = b[sensKey];
    const val = typeof raw === 'string' ? raw.trim() : String(raw?.value || '').trim();
    if (val) available[sensKey] = val;
    else missing.push(sensKey);
  }

  return { available, missing };
}

function summarizeDataStore(dataStore: Record<string, any> | undefined) {
  const ds = dataStore || {};
  const basicsSummary = summarizeBasicsAvailability(ds.basics);
  return {
    basicsAvailable: basicsSummary.available,
    basicsMissing: basicsSummary.missing,
    skillsCount: Array.isArray(ds.skills) ? ds.skills.length : 0,
    skills: Array.isArray(ds.skills) ? ds.skills.slice(0, 15) : [],
    languagesCount: Array.isArray(ds.languages) ? ds.languages.length : 0,
    experiencesCount: Array.isArray(ds.experiences) ? ds.experiences.length : 0,
    projectsCount: Array.isArray(ds.projects) ? ds.projects.length : 0,
    educationsCount: Array.isArray(ds.educations) ? ds.educations.length : 0,
    sampleCollections: Array.isArray(ds._sampleCollections) ? ds._sampleCollections : [],
  };
}

function extractOperationsArray(rawJson: string): unknown[] {
  const trimmed = rawJson.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const cleaned = fenced ? fenced[1].trim() : trimmed;
  const parsed = JSON.parse(cleaned);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.operations)) return parsed.operations;
  throw new Error('operationsJson phải là một mảng JSON chứa các PatchOperation.');
}

export function buildDefaultVersionSummary(ops: PatchOperation[]): string {
  const parts: string[] = [];
  const bp = ops.find((o) => o.op === 'apply_layout_blueprint');
  if (bp && bp.op === 'apply_layout_blueprint') {
    const label =
      bp.blueprint === 'two-column-sidebar'
        ? '2 cột Sidebar'
        : bp.blueprint === 'two-column-balanced'
          ? '2 cột cân bằng'
          : '1 cột cổ điển';
    parts.push(`Dựng bố cục ${label}`);
  }
  const hasTheme = ops.some((o) => o.op === 'update_theme');
  if (hasTheme) parts.push('đổi bảng màu/phông chữ');
  const dataCount = ops.filter(
    (o) =>
      o.op === 'update_data_store' &&
      o.path !== '_sampleCollections' &&
      o.path !== '_aiFabricatedFields',
  ).length;
  if (dataCount > 0) parts.push(`cập nhật ${dataCount} mục nội dung`);
  const nodeOps = ops.filter(
    (o) =>
      o.op === 'add_node' ||
      o.op === 'add_block_preset' ||
      o.op === 'update_node' ||
      o.op === 'reparent_node' ||
      o.op === 'delete_node',
  ).length;
  if (nodeOps > 0 && !bp) parts.push(`chỉnh sửa ${nodeOps} khối bố cục`);

  if (parts.length === 0) return 'Cập nhật CV từ Trợ lý AI';
  const joined = parts.join(' & ');
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/**
 * Builds the 6 LangChain tools for the ModuCV ReAct Canvas Agent:
 * inspect_canvas, read_master_profile, read_node_details, read_url,
 * propose_canvas_patches, and save_cv.
 */
export function createCanvasAgentTools(ctx: CanvasAgentToolContext): DynamicStructuredTool[] {
  let cachedProfileDataStore: Record<string, any> | null = null;
  let fetchedJdInSession: {
    url: string;
    title: string;
    company?: string;
    text: string;
  } | null = null;

  const ensureProfileDataStore = async (): Promise<Record<string, any>> => {
    if (cachedProfileDataStore) return cachedProfileDataStore;
    const profile = await ctx.profilesService.getOrCreate(ctx.userId);
    cachedProfileDataStore = ctx.profilesService.toCvDataStore(profile);
    return cachedProfileDataStore;
  };

  const inspectCanvasTool = new DynamicStructuredTool({
    name: 'inspect_canvas',
    description:
      'Đọc bản đồ cấu trúc cây hiện tại của trang CV (layoutOutline gọn, trạng thái trang trống isEmptyCanvas, bảng màu, và tóm tắt dữ liệu đang có trên CV). Luôn gọi đầu tiên để nắm rõ tình trạng CV.',
    schema: z.object({}) as any,
    func: async () => {
      ctx.onProgress?.('inspect_canvas', 'Đang kiểm tra cấu trúc trang CV hiện tại...');
      const outline = buildLayoutOutline(ctx.workingDoc);
      return JSON.stringify({
        title: ctx.workingDoc.title,
        templateSlug: ctx.workingDoc.templateSlug || 'custom',
        selectedNodeId: ctx.selectedNodeId || null,
        isEmptyCanvas: outline.isEmptyCanvas,
        nodeCount: outline.nodeCount,
        pages: outline.pages,
        layoutOutline: outline.nodes,
        themeColors: ctx.workingDoc.theme?.tokens?.colors || {},
        themeFonts: ctx.workingDoc.theme?.tokens?.fonts || {},
        currentDataStoreSummary: summarizeDataStore(ctx.workingDoc.dataStore),
        targetJobContext: ctx.workingDoc.targetJob?.rawJd
          ? {
              title: ctx.workingDoc.targetJob.title,
              company: ctx.workingDoc.targetJob.company,
              rawJdSnippet: String(ctx.workingDoc.targetJob.rawJd).slice(0, 1200),
            }
          : null,
      });
    },
  });

  const readMasterProfileTool = new DynamicStructuredTool({
    name: 'read_master_profile',
    description:
      'Đọc toàn bộ Hồ sơ gốc của người dùng từ MongoDB (thông tin cá nhân, kinh nghiệm, học vấn, kỹ năng, dự án đã lưu). Dùng khi tạo CV mới, bổ sung nội dung thật, hoặc kiểm tra trường nào người dùng đã có / còn thiếu.',
    schema: z.object({}) as any,
    func: async () => {
      ctx.onProgress?.('read_master_profile', 'Đang đọc Hồ sơ gốc & dự án đã lưu...');
      const fromProfile = await ensureProfileDataStore();
      const basicsInfo = summarizeBasicsAvailability(fromProfile.basics);

      const emptyCollections: string[] = [];
      const availableCollections: Record<string, any> = {};

      for (const key of ['experiences', 'projects', 'educations', 'skills', 'languages'] as const) {
        const arr = Array.isArray(fromProfile[key]) ? fromProfile[key] : [];
        if (arr.length > 0) {
          availableCollections[key] = arr;
        } else {
          emptyCollections.push(key);
        }
      }

      const industryMeta = getCareerIndustry(fromProfile.basics?.industry);
      return JSON.stringify({
        careerIndustry: {
          id: industryMeta.id,
          label: industryMeta.label,
        },
        realBasics: fromProfile.basics,
        availableBasicFields: Object.keys(basicsInfo.available),
        missingBasicFields: basicsInfo.missing,
        availableCollections,
        emptyCollections,
        guidance:
          'Luôn ưu tiên sử dụng realBasics và availableCollections. KHÔNG tự bịa số điện thoại, email, link GitHub/LinkedIn/Website ảo khi thiếu trong realBasics (hãy để trống). Với các mục chuyên môn trong emptyCollections hoặc headline/summary còn trống, bạn được phép dựng nội dung mẫu sát ngành nghề để hoàn thiện CV và BẮT BUỘC ghi chú chi tiết vào fabricatedNotes & sampleCollections khi gọi propose_canvas_patches.',
      });
    },
  });

  const readNodeDetailsTool = new DynamicStructuredTool({
    name: 'read_node_details',
    description:
      'Đọc đầy đủ thuộc tính (frame, props, content, binding, childrenIds) của tối đa 8 khối cụ thể khi cần chỉnh sửa vị trí, kiểu dáng hoặc nội dung sâu của từng khối.',
    schema: z.object({
      nodeIds: z.array(z.string()).min(1).max(8).describe('Danh sách ID các khối cần đọc chi tiết'),
    }) as any,
    func: async ({ nodeIds }: { nodeIds: string[] }) => {
      ctx.onProgress?.('read_node_details', `Đang kiểm tra chi tiết ${nodeIds.length} khối...`);
      const details = nodeIds
        .slice(0, 8)
        .map((id) => ctx.workingDoc.nodes[id])
        .filter(Boolean);
      return JSON.stringify({
        found: details.length,
        nodes: details,
      });
    },
  });

  const readUrlTool = new DynamicStructuredTool({
    name: 'read_url',
    description:
      'Mở trình duyệt đọc nội dung sạch từ một đường dẫn web (link tin tuyển dụng JD, portfolio, hoặc link GitHub repository công khai).',
    schema: z.object({
      url: z.string().describe('Đường dẫn http/https cần đọc'),
      githubUsername: z
        .string()
        .optional()
        .describe('GitHub username của ứng viên (nếu đang đọc link GitHub repo để lọc commit)'),
    }) as any,
    func: async ({ url, githubUsername }: { url: string; githubUsername?: string }) => {
      const isGithubRepo = /github\.com\/[^/\s]+\/[^/\s]+/i.test(url);
      ctx.onProgress?.(
        'read_url',
        isGithubRepo
          ? 'Đang mở trình duyệt đọc kho mã nguồn GitHub...'
          : 'Đang mở trình duyệt đọc nội dung đường dẫn...',
      );
      try {
        if (isGithubRepo) {
          const report = await ctx.webReader.inspectGithubRepo(
            { repoUrl: url },
            githubUsername,
            ctx.signal,
          );
          return JSON.stringify({
            kind: 'github_repo',
            repo: `${report.owner}/${report.repo}`,
            about: report.about,
            topics: report.topics,
            rootFiles: report.rootFiles.slice(0, 20),
            manifests: report.manifests,
            readme: report.readme,
            contributorCommits: report.contributorCommits,
            recentCommits: report.recentCommits,
          });
        }
        const page = await ctx.webReader.readWebPage(url, ctx.signal);
        fetchedJdInSession = {
          url: page.finalUrl,
          title: page.extractedJobTitle || page.title,
          company: page.extractedCompany,
          text: page.text,
        };
        return JSON.stringify({
          kind: 'web_page',
          url: page.finalUrl,
          title: page.extractedJobTitle || page.title,
          company: page.extractedCompany || undefined,
          content: page.text,
        });
      } catch (err) {
        return JSON.stringify({
          error: (err as Error).message,
        });
      }
    },
  });

  const saveCvTool = new DynamicStructuredTool({
    name: 'save_cv',
    description:
      'Lưu trực tiếp trạng thái CV hiện tại vào cơ sở dữ liệu MongoDB kèm chú thích phiên bản trực quan. Chỉ gọi khi người dùng yêu cầu rõ ràng lưu CV hoặc đổi tiêu đề rồi lưu.',
    schema: z.object({
      title: z
        .string()
        .optional()
        .describe('Tiêu đề CV mới nếu người dùng muốn đổi tên khi lưu'),
      commitMessage: z
        .string()
        .describe('Chú thích phiên bản ngắn gọn, trực quan (5-12 từ tiếng Việt) để lưu vào Lịch sử phiên bản'),
    }) as any,
    func: async ({ title, commitMessage }: { title?: string; commitMessage: string }) => {
      const nextTitle = title?.trim() || ctx.workingDoc.title;
      const cleanMsg = (commitMessage || '').trim() || 'Lưu thay đổi CV';
      ctx.onProgress?.('save_cv', `Đang lưu CV (${cleanMsg})...`);

      const saved = await ctx.cvsService.update(ctx.userId, ctx.cvId, {
        title: nextTitle,
        theme: ctx.workingDoc.theme,
        dataStore: ctx.workingDoc.dataStore,
        pages: ctx.workingDoc.pages,
        nodes: ctx.workingDoc.nodes,
        commitMessage: cleanMsg,
      });

      ctx.workingDoc.title = saved.title;
      ctx.onSaved?.({
        version: saved.version,
        title: saved.title,
        commitMessage: cleanMsg,
      });

      return JSON.stringify({
        saved: true,
        version: saved.version,
        title: saved.title,
        commitMessage: cleanMsg,
      });
    },
  });

  const proposeCanvasPatchesTool = new DynamicStructuredTool({
    name: 'propose_canvas_patches',
    description:
      'Gửi danh sách thao tác chỉnh sửa CV (PatchOperation[]) để hệ thống kiểm chứng bố cục A4 và chuẩn bị cho người dùng bấm Áp dụng. BẮT BUỘC gọi tool này mỗi khi người dùng yêu cầu tạo CV, thêm/xóa/di chuyển khối, đổi bố cục, đổi màu hoặc sửa nội dung.',
    schema: z.object({
      explanation: z
        .string()
        .describe(
          'Giải thích súc tích 2-3 câu bằng tiếng Việt tự nhiên cho người dùng (KHÔNG liệt kê dài dòng, KHÔNG ghi tên biến kỹ thuật)',
        ),
      versionSummary: z
        .string()
        .describe(
          'Tiêu đề phiên bản cực ngắn 5-10 từ tiếng Việt để ghi vào Lịch sử phiên bản khi người dùng bấm Áp dụng (VD: "Dựng CV Full-Stack 2 cột kèm nội dung mẫu")',
        ),
      operationsJson: z
        .string()
        .describe('Chuỗi JSON hợp lệ là một mảng PatchOperation[]'),
      sampleCollections: z
        .array(z.enum(['experiences', 'projects', 'educations']))
        .optional()
        .describe(
          'Liệt kê những danh sách (experiences, projects, educations) mà bạn đã tự tạo nội dung mẫu vì Hồ sơ gốc đang trống',
        ),
      fabricatedNotes: z
        .array(z.string())
        .optional()
        .describe(
          'Danh sách ghi chú ngắn bằng tiếng Việt nêu rõ bất kỳ thông tin, kỹ năng, số liệu ước lượng hoặc mục mẫu nào bạn đã tự tạo/bổ sung ngoài Hồ sơ gốc để người dùng tự kiểm tra và chỉnh sửa lại (KHÔNG ghi tên biến kỹ thuật)',
        ),
      jdTitle: z
        .string()
        .optional()
        .describe('Tên vị trí tuyển dụng trích từ JD (nếu đang dựng CV theo JD)'),
    }) as any,
    func: async ({
      explanation,
      versionSummary,
      operationsJson,
      sampleCollections,
      fabricatedNotes,
      jdTitle,
    }: {
      explanation: string;
      versionSummary: string;
      operationsJson: string;
      sampleCollections?: Array<'experiences' | 'projects' | 'educations'>;
      fabricatedNotes?: string[];
      jdTitle?: string;
    }) => {
      ctx.onProgress?.('validate_patches', 'Đang kiểm tra bố cục A4 & đối chiếu dữ liệu gốc...');

      let rawOps: unknown[];
      try {
        rawOps = extractOperationsArray(operationsJson);
      } catch (err) {
        return `ERROR: JSON không hợp lệ (${(err as Error).message}). Hãy xuất mảng JSON hợp lệ và gọi lại propose_canvas_patches.`;
      }

      if (rawOps.length === 0) {
        return 'ERROR: Danh sách operations đang rỗng. Nếu người dùng yêu cầu tạo hoặc chỉnh sửa CV, bạn phải tạo ít nhất 1 PatchOperation cụ thể rồi gọi lại propose_canvas_patches.';
      }

      const parsed = z.array(PatchOperationSchema).safeParse(rawOps);
      if (!parsed.success) {
        const issueText = parsed.error.issues
          .slice(0, 4)
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ');
        return `ERROR: PatchOperation sai định dạng schema (${issueText}). Hãy sửa đúng schema và gọi lại propose_canvas_patches.`;
      }

      const finalOps: PatchOperation[] = [...parsed.data];
      const preview = applyPatchOperations(ctx.workingDoc, finalOps);
      const sanity = validateLayoutSanity(preview);
      if (!sanity.valid) {
        const msg = sanity.issues.map((i) => i.message).join(' | ');
        return `ERROR: Bố cục sau khi áp dụng bị lỗi (${msg}). Tuyệt đối không đặt direction="row" cho Container >3 cột trên A4, hãy dùng apply_layout_blueprint cho bố cục toàn trang rồi gọi lại propose_canvas_patches.`;
      }

      const resultOutline = buildLayoutOutline(preview);
      if (resultOutline.isEmptyCanvas) {
        return 'ERROR: Trang CV sau khi áp dụng vẫn đang TRỐNG (0 khối hiển thị)! Bạn đã quên phát lệnh apply_layout_blueprint hoặc add_block_preset để dựng khung CV. Hãy bổ sung apply_layout_blueprint ở đầu mảng operations rồi gọi lại propose_canvas_patches.';
      }

      // Deterministic audit against real Master Profile whenever AI updates CV content or declares sample data
      const touchedDataStore = finalOps.some(
        (op) =>
          op.op === 'update_data_store' &&
          op.path !== '_sampleCollections' &&
          op.path !== '_aiFabricatedFields',
      );
      const declaredSamples = Array.from(new Set(sampleCollections || []));
      const declaredNotes = Array.isArray(fabricatedNotes)
        ? fabricatedNotes.map((n) => String(n || '').trim()).filter(Boolean)
        : [];

      let detectedSamples: string[] = [...declaredSamples];
      let detectedFabricated: AiFabricatedItem[] = [];

      if (touchedDataStore || declaredSamples.length > 0 || declaredNotes.length > 0) {
        const realProfile = await ensureProfileDataStore();
        const audit = detectFabricatedCvFields(
          realProfile,
          preview.dataStore,
          declaredNotes,
          declaredSamples,
        );
        detectedSamples = audit.sampleCollections;
        detectedFabricated = audit.fabricatedFields;

        // Keep `_sampleCollections` & `_aiFabricatedFields` synchronized in finalOps
        const filteredOps = finalOps.filter(
          (op) =>
            !(
              op.op === 'update_data_store' &&
              (op.path === '_sampleCollections' || op.path === '_aiFabricatedFields')
            ),
        );
        finalOps.length = 0;
        finalOps.push(...filteredOps);

        finalOps.push({
          op: 'update_data_store',
          path: '_sampleCollections',
          value: detectedSamples,
        });
        finalOps.push({
          op: 'update_data_store',
          path: '_aiFabricatedFields',
          value: detectedFabricated,
        });
      }

      // Preserve JD context (without ATS scoring) if Agent read a JD link during this session
      const hasExplicitTargetJobOp = finalOps.some((op) => op.op === 'update_target_job');
      if (!hasExplicitTargetJobOp && fetchedJdInSession) {
        finalOps.push({
          op: 'update_target_job',
          targetJob: {
            title: jdTitle?.trim() || fetchedJdInSession.title || ctx.workingDoc.targetJob?.title || '',
            company: fetchedJdInSession.company || ctx.workingDoc.targetJob?.company || '',
            rawJd: fetchedJdInSession.text,
          },
        });
      }

      const cleanVersionSummary =
        (versionSummary || '').trim().slice(0, 90) || buildDefaultVersionSummary(finalOps);

      ctx.onProposalAccepted({
        explanation: explanation.trim(),
        versionSummary: cleanVersionSummary,
        operations: finalOps,
        sampleCollections: detectedSamples,
        fabricatedFields: detectedFabricated,
      });

      return `SUCCESS: Đề xuất gồm ${finalOps.length} thao tác hợp lệ (${resultOutline.nodeCount} khối trên trang A4${detectedFabricated.length > 0 ? `, đã ghi chú ${detectedFabricated.length} mục nội dung AI tự tạo/gợi ý cho người dùng kiểm tra` : ''}). Hãy trả lời cực kỳ súc tích (tối đa 2-3 câu ngắn, không lặp lại danh sách chi tiết) bằng tiếng Việt tự nhiên.`;
    },
  });

  return [
    inspectCanvasTool,
    readMasterProfileTool,
    readNodeDetailsTool,
    readUrlTool,
    saveCvTool,
    proposeCanvasPatchesTool,
  ];
}
