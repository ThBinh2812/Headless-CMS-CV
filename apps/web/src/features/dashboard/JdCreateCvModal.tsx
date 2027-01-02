import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  FolderGit2,
  Globe,
  Loader2,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { AgentProgressCard } from '../../components/AgentProgressCard';
import { Modal } from '../../components/Modal';
import { TemplateWireframe } from '../../components/TemplateWireframe';
import { api, API_BASE_URL, getAccessToken } from '../../lib/api';
import { useToastStore } from '../../stores/toast.store';

export interface TemplateListItem {
  slug: string;
  name: string;
  description: string;
}

interface JdCreateCvModalProps {
  open: boolean;
  onClose: () => void;
  templates: TemplateListItem[];
  onCreated: (cvId: string) => void;
}

function shortTemplateName(slug: string, fallbackName: string): string {
  if (slug === 'modern-sidebar') return '2 cột Sidebar';
  if (slug === 'ats-clean-executive') return '1 cột cổ điển';
  if (slug === 'two-column-balanced') return '2 cột cân bằng';
  return fallbackName;
}

export const JdCreateCvModal: React.FC<JdCreateCvModalProps> = ({
  open,
  onClose,
  templates,
  onCreated,
}) => {
  const showToast = useToastStore((s) => s.show);

  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jdUrl, setJdUrl] = useState('');
  const [fetchingJdUrl, setFetchingJdUrl] = useState(false);
  const [jdText, setJdText] = useState('');
  const [jdCleanBadge, setJdCleanBadge] = useState('');

  const [templateSlug, setTemplateSlug] = useState<string>('auto');
  const [language, setLanguage] = useState<'vi' | 'en'>('vi');
  const [showGithubBox, setShowGithubBox] = useState(false);
  const [repoInput, setRepoInput] = useState('');

  const [generating, setGenerating] = useState(false);
  const [progressLogs, setProgressLogs] = useState<Array<{ step: string; detail: string }>>([]);
  const [wizardError, setWizardError] = useState('');
  const genAbortRef = useRef<AbortController | null>(null);

  const selectableTemplates = templates.filter((t) => t.slug !== 'blank-canvas');

  const stopAiGenerator = () => {
    if (genAbortRef.current) {
      genAbortRef.current.abort();
      genAbortRef.current = null;
    }
    setGenerating(false);
    setProgressLogs((prev) => [
      ...prev,
      { step: 'stopped', detail: 'Đã dừng quá trình tạo CV theo yêu cầu của bạn.' },
    ]);
  };

  const fetchJdFromLink = async () => {
    const trimmed = jdUrl.trim();
    if (!trimmed || fetchingJdUrl) return;
    setFetchingJdUrl(true);
    setWizardError('');
    setJdCleanBadge('');
    try {
      const { data } = await api.post('/web-reader/fetch-url', { url: trimmed });
      const cleanText = data.text || '';
      setJdText(cleanText);
      if (data.extractedJobTitle) {
        setJobTitle(data.extractedJobTitle);
      } else if (!jobTitle.trim() && data.title) {
        setJobTitle(String(data.title).split(/[|\-–—]/)[0].trim().slice(0, 60));
      }
      if (data.extractedCompany) {
        setCompany(data.extractedCompany);
      }
      const chars = data.charCount || cleanText.length;
      setJdCleanBadge(`Đã lọc sạch nội dung JD (${chars} ký tự)`);
      showToast({
        variant: 'success',
        message: 'Đã đọc & lọc sạch thông tin tuyển dụng từ đường dẫn.',
      });
    } catch (err: any) {
      setWizardError(
        err?.response?.data?.message || err.message || 'Không thể đọc đường dẫn JD.',
      );
    } finally {
      setFetchingJdUrl(false);
    }
  };

  const runAiGenerator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jdText.trim() && !jdUrl.trim()) {
      setWizardError('Vui lòng dán nội dung mô tả công việc (JD) hoặc nhập đường dẫn tuyển dụng.');
      return;
    }
    if (generating && genAbortRef.current) {
      genAbortRef.current.abort();
      genAbortRef.current = null;
    }

    const controller = new AbortController();
    genAbortRef.current = controller;

    setGenerating(true);
    setWizardError('');
    setProgressLogs([{ step: 'start', detail: 'Đang phân tích JD và chuẩn bị dữ liệu...' }]);

    const githubRepos = repoInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.includes('/'))
      .map((s) => {
        const [owner, repo] = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '').split('/');
        return { owner, repo };
      })
      .filter((r) => r.owner && r.repo);

    try {
      const res = await fetch(`${API_BASE_URL}/agent/generate-cv/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAccessToken()}`,
        },
        credentials: 'include',
        signal: controller.signal,
        body: JSON.stringify({
          jobTitle,
          company,
          jdText,
          jdUrl: jdUrl.trim() || undefined,
          templateSlug,
          language,
          githubRepos,
        }),
      });

      if (!res.ok || !res.body) throw new Error(`Lỗi máy chủ (${res.status})`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const eventMatch = /^event:\s*(.+)$/m.exec(chunk);
          const dataMatch = /^data:\s*(.+)$/m.exec(chunk);
          if (!dataMatch) continue;
          const eventName = eventMatch?.[1]?.trim() || 'message';
          const payload = JSON.parse(dataMatch[1]);

          if (eventName === 'progress') {
            setProgressLogs((prev) => [...prev, { step: payload.step, detail: payload.detail }]);
          } else if (eventName === 'error') {
            setWizardError(payload.message || 'Không thể tạo CV');
          } else if (eventName === 'result' && payload.cv?._id) {
            onClose();
            onCreated(payload.cv._id);
            return;
          }
        }
      }
    } catch (err: any) {
      if (controller.signal.aborted || err?.name === 'AbortError') return;
      setWizardError(err?.message || 'Lỗi kết nối');
    } finally {
      if (genAbortRef.current === controller) {
        genAbortRef.current = null;
        setGenerating(false);
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeDisabled={generating}
      title="Tạo CV tự động từ Mô tả công việc (JD)"
      subtitle="Kết hợp Hồ sơ gốc với tin tuyển dụng để AI dựng bố cục A4 và tự động đánh dấu rõ các mục nội dung mẫu cần rà soát."
      maxWidth="4xl"
      bodyClassName="p-0"
    >
      <form onSubmit={runAiGenerator} className="flex flex-col text-xs">
        <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* LEFT 7/12: JD Link + Title/Company + Cleaned JD Text */}
          <div className="space-y-4 p-5 lg:col-span-7">
            <div>
              <label className="mb-1.5 block font-semibold text-[#334155]">
                Đọc nhanh từ đường dẫn tin tuyển dụng (tùy chọn)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  disabled={generating || fetchingJdUrl}
                  value={jdUrl}
                  onChange={(e) => setJdUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && jdUrl.trim()) {
                      e.preventDefault();
                      fetchJdFromLink();
                    }
                  }}
                  placeholder="https://..."
                  className="h-9 min-w-0 flex-1 rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F8FAFC]"
                />
                <button
                  type="button"
                  disabled={generating || fetchingJdUrl || !jdUrl.trim()}
                  onClick={fetchJdFromLink}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] disabled:opacity-40"
                >
                  {fetchingJdUrl ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Globe size={13} />
                  )}
                  <span>Đọc từ link</span>
                </button>
              </div>
              {jdCleanBadge && (
                <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
                  <Check size={12} /> {jdCleanBadge}
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">Vị trí ứng tuyển</label>
                <input
                  disabled={generating}
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="VD: Full-Stack Developer"
                  className="h-9 w-full rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  Công ty (tùy chọn)
                </label>
                <input
                  disabled={generating}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Tên công ty tuyển dụng"
                  className="h-9 w-full rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-semibold text-[#334155]">
                  Nội dung Mô tả tuyển dụng (JD) {!jdUrl.trim() ? '*' : ''}
                </label>
                <div className="flex items-center gap-2 text-[10.5px] text-[#94A3B8]">
                  <span>{jdText.length} ký tự</span>
                  {jdText.length > 0 && !generating && (
                    <button
                      type="button"
                      onClick={() => {
                        setJdText('');
                        setJdCleanBadge('');
                      }}
                      className="inline-flex items-center gap-0.5 text-[#64748B] hover:text-[#DC2626]"
                    >
                      <X size={11} /> Xóa
                    </button>
                  )}
                </div>
              </div>
              <textarea
                required={!jdUrl.trim()}
                disabled={generating}
                rows={8}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Dán nội dung mô tả công việc, yêu cầu ứng viên vào đây hoặc bấm Đọc từ link ở trên..."
                className="studio-scroll w-full rounded-md border border-[#CBD5E1] p-3 text-xs leading-relaxed text-[#0F172A] focus:border-[#2563EB] focus:outline-none disabled:bg-[#F8FAFC]"
              />
            </div>
          </div>

          {/* RIGHT 5/12: Visual Layout Picker + Language Segmented Toggle + Optional GitHub */}
          <div className="flex flex-col justify-between gap-4 bg-[#F8FAFC] p-5 lg:col-span-5">
            <div className="space-y-4">
              {/* Visual A4 Blueprint Selector (Dynamic from API templates + Auto AI pick) */}
              <div>
                <label className="mb-2 block font-semibold text-[#334155]">
                  Chọn bố cục trang A4
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      slug: 'auto',
                      label: 'AI tự chọn',
                      sub: 'Tối ưu theo ngành JD',
                    },
                    ...selectableTemplates.map((t) => ({
                      slug: t.slug,
                      label: shortTemplateName(t.slug, t.name),
                      sub: t.slug === 'ats-clean-executive' ? 'Tối giản, mạch lạc' : 'Hiện đại, rõ khối',
                    })),
                  ].map((opt) => {
                    const selected = templateSlug === opt.slug;
                    return (
                      <button
                        key={opt.slug}
                        type="button"
                        disabled={generating}
                        onClick={() => setTemplateSlug(opt.slug)}
                        className={`relative rounded-lg border p-2 text-left transition ${selected
                            ? 'border-[#2563EB] bg-white shadow-xs ring-1 ring-[#2563EB]/30'
                            : 'border-[#E2E8F0] bg-white/70 hover:border-[#94A3B8] hover:bg-white'
                          }`}
                      >
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#2563EB] text-white">
                            <Check size={10} />
                          </span>
                        )}
                        <TemplateWireframe slug={opt.slug} compact />
                        <div className="mt-1.5 truncate text-[11px] font-semibold text-[#0F172A]">
                          {opt.label}
                        </div>
                        <div className="truncate text-[10px] text-[#64748B]">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language Segmented Control */}
              <div>
                <label className="mb-1.5 block font-semibold text-[#334155]">Ngôn ngữ CV</label>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[#E2E8F0] bg-white p-1">
                  {(
                    [
                      { id: 'vi', label: 'Tiếng Việt' },
                      { id: 'en', label: 'English' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={generating}
                      onClick={() => setLanguage(opt.id)}
                      className={`rounded py-1.5 text-[11.5px] font-semibold transition ${language === opt.id
                          ? 'bg-[#131B36] text-white'
                          : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Collapsible Optional GitHub Repos */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white">
                <button
                  type="button"
                  onClick={() => setShowGithubBox((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[11.5px] font-medium text-[#334155] hover:text-[#0F172A]"
                >
                  <span className="flex items-center gap-1.5">
                    <FolderGit2 size={13} className="text-[#64748B]" />
                    <span>Đọc thêm kho GitHub (tùy chọn)</span>
                  </span>
                  {showGithubBox ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                </button>
                {showGithubBox && (
                  <div className="border-t border-[#F1F5F9] p-3">
                    <textarea
                      rows={2}
                      disabled={generating}
                      value={repoInput}
                      onChange={(e) => setRepoInput(e.target.value)}
                      placeholder="owner/repo (mỗi dòng 1 repo công khai)"
                      className="w-full rounded-md border border-[#CBD5E1] p-2 font-mono text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Live Progress / Error Box */}
            <div className="space-y-2">
              <AgentProgressCard
                active={generating}
                label={progressLogs[progressLogs.length - 1]?.detail || 'AI Agent đang tổng hợp CV...'}
              />

              {progressLogs.length > 1 && generating && (
                <div className="max-h-24 space-y-0.5 overflow-y-auto rounded-md border border-[#E2E8F0] bg-white px-2.5 py-2 text-[10.5px] text-[#64748B]">
                  {progressLogs.slice(0, -1).map((log, i) => (
                    <div key={i} className="truncate">
                      ✓ {log.detail}
                    </div>
                  ))}
                </div>
              )}

              {wizardError && (
                <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] text-[#991B1B]">
                  {wizardError}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clean Fixed Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-white px-5 py-3.5">
          <div className="ml-auto flex items-center gap-2">
            {generating ? (
              <button
                type="button"
                onClick={stopAiGenerator}
                className="flex items-center gap-1.5 rounded-md bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                <Square size={11} fill="currentColor" /> Dừng Agent
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#CBD5E1] px-4 py-2 text-xs font-medium text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
              >
                Hủy
              </button>
            )}
            <button
              type="submit"
              disabled={generating || fetchingJdUrl || (!jdText.trim() && !jdUrl.trim())}
              className="flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-45"
            >
              {generating ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Sparkles size={13} />
              )}
              <span>{generating ? 'Đang dựng CV...' : 'Tạo CV với AI'}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
