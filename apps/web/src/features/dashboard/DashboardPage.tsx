import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Copy, Globe, Loader2, Square, Trash2 } from 'lucide-react';
import { AgentProgressCard } from '../../components/AgentProgressCard';
import { AppNavbar } from '../../components/AppNavbar';
import { Modal } from '../../components/Modal';
import { api, API_BASE_URL, getAccessToken } from '../../lib/api';
import { confirmAction } from '../../stores/confirm.store';
import { useToastStore } from '../../stores/toast.store';

function TemplateWireframe({ slug }: { slug: string }) {
  if (slug === 'blank-canvas') {
    return (
      <div className="flex h-36 w-full flex-col items-center justify-center rounded border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 text-center">
        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-sm font-semibold text-[#64748B]">
          +
        </div>
        <div className="mt-2 text-[11px] font-semibold text-[#334155]">Trang A4 trống</div>
        <div className="mt-0.5 text-[10px] text-[#94A3B8]">Tự kéo thả hoặc dùng Trợ lý AI</div>
      </div>
    );
  }

  if (slug === 'modern-sidebar') {
    return (
      <div className="flex h-36 w-full overflow-hidden rounded border border-[#E2E8F0] bg-white p-2.5 shadow-xs">
        <div className="w-[34%] space-y-2 rounded-xs bg-[#131B36] p-2">
          <div className="h-2.5 w-3/4 rounded-xs bg-white/85" />
          <div className="h-1.5 w-1/2 rounded-xs bg-[#60A5FA]" />
          <div className="mt-3 space-y-1">
            <div className="h-1 w-full rounded-xs bg-white/25" />
            <div className="h-1 w-4/5 rounded-xs bg-white/25" />
            <div className="h-1 w-2/3 rounded-xs bg-white/25" />
          </div>
          <div className="mt-3 flex flex-wrap gap-1">
            <span className="h-2 w-7 rounded-xs bg-white/20" />
            <span className="h-2 w-6 rounded-xs bg-white/20" />
            <span className="h-2 w-8 rounded-xs bg-white/20" />
          </div>
        </div>
        <div className="flex-1 space-y-2.5 pl-3 pt-1">
          <div className="space-y-1">
            <div className="h-1.5 w-14 rounded-xs bg-[#2563EB]" />
            <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
            <div className="h-1.5 w-5/6 rounded-xs bg-[#E2E8F0]" />
          </div>
          <div className="space-y-1">
            <div className="h-1.5 w-16 rounded-xs bg-[#131B36]" />
            <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
            <div className="h-1.5 w-11/12 rounded-xs bg-[#E2E8F0]" />
            <div className="h-1.5 w-3/4 rounded-xs bg-[#E2E8F0]" />
          </div>
        </div>
      </div>
    );
  }

  if (slug === 'two-column-balanced') {
    return (
      <div className="flex h-36 w-full flex-col overflow-hidden rounded border border-[#E2E8F0] bg-white p-2.5 shadow-xs">
        <div className="space-y-1 border-b border-[#0F172A] pb-1.5">
          <div className="h-2.5 w-24 rounded-xs bg-[#0F172A]" />
          <div className="h-1.5 w-16 rounded-xs bg-[#2563EB]" />
        </div>
        <div className="mt-2 flex flex-1 gap-2.5">
          <div className="w-[34%] space-y-1.5 rounded-xs bg-[#F1F5F9] p-1.5">
            <div className="h-1.5 w-10 rounded-xs bg-[#2563EB]" />
            <div className="h-1 w-full rounded-xs bg-[#CBD5E1]" />
            <div className="h-1 w-4/5 rounded-xs bg-[#CBD5E1]" />
            <div className="mt-2 flex flex-wrap gap-1">
              <span className="h-2 w-6 rounded-xs bg-white" />
              <span className="h-2 w-5 rounded-xs bg-white" />
            </div>
          </div>
          <div className="flex-1 space-y-2 pt-0.5">
            <div className="space-y-1">
              <div className="h-1.5 w-14 rounded-xs bg-[#0F172A]" />
              <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
              <div className="h-1.5 w-5/6 rounded-xs bg-[#E2E8F0]" />
            </div>
            <div className="space-y-1">
              <div className="h-1.5 w-16 rounded-xs bg-[#2563EB]" />
              <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
              <div className="h-1.5 w-4/5 rounded-xs bg-[#E2E8F0]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-36 w-full flex-col justify-between overflow-hidden rounded border border-[#E2E8F0] bg-white p-3 shadow-xs">
      <div className="flex flex-col items-center gap-1 border-b border-[#E2E8F0] pb-2">
        <div className="h-2.5 w-28 rounded-xs bg-[#131B36]" />
        <div className="h-1.5 w-20 rounded-xs bg-[#2563EB]" />
        <div className="h-1 w-36 rounded-xs bg-[#CBD5E1]" />
      </div>
      <div className="space-y-2 pt-2">
        <div className="space-y-1">
          <div className="h-1.5 w-16 rounded-xs bg-[#2563EB]" />
          <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
          <div className="h-1.5 w-5/6 rounded-xs bg-[#E2E8F0]" />
        </div>
        <div className="space-y-1">
          <div className="h-1.5 w-20 rounded-xs bg-[#131B36]" />
          <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
          <div className="h-1.5 w-4/5 rounded-xs bg-[#E2E8F0]" />
        </div>
      </div>
    </div>
  );
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const showToast = useToastStore((s) => s.show);

  const [cvs, setCvs] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showJdModal, setShowJdModal] = useState(false);

  // JD-to-CV form
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jdUrl, setJdUrl] = useState('');
  const [fetchingJdUrl, setFetchingJdUrl] = useState(false);
  const [jdText, setJdText] = useState('');
  const [templateSlug, setTemplateSlug] = useState('modern-sidebar');
  const [language, setLanguage] = useState<'vi' | 'en'>('vi');
  const [repoInput, setRepoInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const genAbortRef = useRef<AbortController | null>(null);
  const [progressLogs, setProgressLogs] = useState<Array<{ step: string; detail: string }>>([]);
  const [wizardError, setWizardError] = useState('');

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

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [cvRes, tplRes] = await Promise.all([api.get('/cvs'), api.get('/templates')]);
      setCvs(cvRes.data);
      setTemplates(tplRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const createFromTemplate = async (slug: string, name: string) => {
    const { data } = await api.post('/cvs', {
      title: name,
      templateSlug: slug,
      hydrateFromProfile: true,
    });
    navigate(`/editor/${data._id}`);
  };

  const duplicateCv = async (id: string) => {
    await api.post(`/cvs/${id}/duplicate`);
    fetchAll();
  };

  const deleteCv = async (cv: { _id: string; title: string }) => {
    const ok = await confirmAction({
      title: 'Xóa bản CV này?',
      description: `Bản CV "${cv.title}" và toàn bộ lịch sử phiên bản của nó sẽ bị xóa vĩnh viễn. Bạn có chắc chắn muốn tiếp tục?`,
      confirmLabel: 'Xóa CV',
      cancelLabel: 'Giữ lại',
      variant: 'danger',
    });
    if (!ok) return;
    await api.delete(`/cvs/${cv._id}`);
    showToast({ variant: 'success', message: `Đã xóa CV "${cv.title}".` });
    fetchAll();
  };

  const fetchJdFromLink = async () => {
    const trimmed = jdUrl.trim();
    if (!trimmed || fetchingJdUrl) return;
    setFetchingJdUrl(true);
    setWizardError('');
    try {
      const { data } = await api.post('/web-reader/fetch-url', { url: trimmed });
      const merged = data.title ? `${data.title}\n\n${data.text}` : data.text || '';
      setJdText(merged);
      if (!jobTitle.trim() && data.title) {
        setJobTitle(String(data.title).split(/[|\-–—]/)[0].trim().slice(0, 60));
      }
      showToast({
        variant: 'success',
        message: `Đã đọc nội dung JD từ đường dẫn (${data.charCount || merged.length} ký tự).`,
      });
    } catch (err: any) {
      const msg = err?.response?.data?.message || err.message || 'Không thể đọc đường dẫn JD.';
      setWizardError(msg);
    } finally {
      setFetchingJdUrl(false);
    }
  };

  const runAiGenerator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jdText.trim() && !jdUrl.trim()) {
      setWizardError('Vui lòng nhập nội dung mô tả công việc (JD) hoặc dán đường dẫn trang tuyển dụng.');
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
        const [owner, repo] = s.replace(/^https?:\/\/github\.com\//i, '').split('/');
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
            setShowJdModal(false);
            navigate(`/editor/${payload.cv._id}?aiGenerated=1`);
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
    <div className="min-h-screen bg-[#F5F7FB] text-[#0F172A]">
      <AppNavbar
        rightSlot={
          <button
            onClick={() => setShowJdModal(true)}
            className="rounded-md bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            Tạo CV ngay
          </button>
        }
      />

      {/* Compact Professional Navy Banner */}
      <section className="bg-[#131B36] text-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Tạo CV chuyên nghiệp, chuẩn ATS trong vài phút
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">
              Dán mô tả công việc để hệ thống tự động tổng hợp từ hồ sơ gốc & GitHub của bạn, sau đó
              kéo thả tinh chỉnh trực tiếp trên trang A4 và xuất PDF sắc nét.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setShowJdModal(true)}
                className="flex items-center gap-2 rounded-md bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
              >
                Tạo CV từ JD <ArrowRight size={14} />
              </button>
              <Link
                to="/vault"
                className="rounded-md border border-white/20 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-white/10"
              >
                Cập nhật hồ sơ gốc
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap gap-5 text-[11px] text-[#94A3B8]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-[#60A5FA]" /> Tối ưu hệ thống lọc ATS
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-[#60A5FA]" /> Xuất PDF chuẩn A4 sắc nét
              </span>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
        {/* User CVs Table */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">CV của bạn</h2>
              <p className="text-xs text-[#64748B]">Quản lý và mở lại các bản CV đã tạo.</p>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-xs text-[#64748B]">
              <Loader2 size={14} className="animate-spin text-[#2563EB]" /> Đang tải...
            </div>
          ) : cvs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[#0F172A]">Bạn chưa có bản CV nào</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Chọn một mẫu CV tiêu biểu bên dưới hoặc tạo tự động từ JD.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
              <div className="grid grid-cols-12 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-2.5 text-[11px] font-semibold text-[#64748B]">
                <div className="col-span-6">Tên CV</div>
                <div className="col-span-2">Trạng thái</div>
                <div className="col-span-2">Cập nhật</div>
                <div className="col-span-2 text-right">Thao tác</div>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
                {cvs.map((cv) => (
                  <div
                    key={cv._id}
                    className="grid grid-cols-12 items-center px-5 py-3.5 text-sm transition hover:bg-[#F8FAFC]"
                  >
                    <div className="col-span-6 pr-4">
                      <Link
                        to={`/editor/${cv._id}`}
                        className="font-semibold text-[#0F172A] hover:text-[#2563EB]"
                      >
                        {cv.title}
                      </Link>
                      {cv.targetJob?.atsScore !== undefined && (
                        <span className="ml-2.5 rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#1D4ED8]">
                          ATS {cv.targetJob.atsScore}%
                        </span>
                      )}
                    </div>
                    <div className="col-span-2 text-xs text-[#64748B]">
                      {cv.visibility === 'public'
                        ? 'Công khai'
                        : cv.visibility === 'unlisted'
                          ? 'Qua đường dẫn'
                          : 'Riêng tư'}
                    </div>
                    <div className="col-span-2 text-xs text-[#64748B]">
                      {new Date(cv.updatedAt).toLocaleDateString('vi-VN')}
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-1.5">
                      <Link
                        to={`/editor/${cv._id}`}
                        className="rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                      >
                        Chỉnh sửa
                      </Link>
                      <button
                        title="Nhân bản"
                        onClick={() => duplicateCv(cv._id)}
                        className="rounded p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        title="Xóa"
                        onClick={() => deleteCv(cv)}
                        className="rounded p-1.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Featured Templates with clean wireframe previews like reference */}
        <section>
          <div className="mb-4">
            <h2 className="text-lg font-bold text-[#0F172A]">Mẫu CV tiêu biểu</h2>
            <p className="text-xs text-[#64748B]">
              Thiết kế tối giản, tổ chức theo từng khối rõ ràng để kéo thả linh hoạt không bể bố cục.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {templates.map((tpl) => (
              <div
                key={tpl.slug}
                className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs transition hover:border-[#2563EB]/60"
              >
                <div>
                  <TemplateWireframe slug={tpl.slug} />
                  <h3 className="mt-3.5 text-sm font-bold text-[#0F172A]">{tpl.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{tpl.description}</p>
                </div>
                <button
                  onClick={() => createFromTemplate(tpl.slug, tpl.name)}
                  className="mt-4 w-full rounded-md border border-[#CBD5E1] bg-white py-2 text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                >
                  Dùng mẫu này
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* JD-TO-CV MODAL (using shared Modal & AgentProgressCard) */}
      <Modal
        open={showJdModal}
        onClose={() => setShowJdModal(false)}
        closeDisabled={generating}
        title="Tạo CV tự động từ JD"
        subtitle="AI Agent tổng hợp từ Hồ sơ gốc & GitHub để dựng bản CV chuẩn ATS."
        maxWidth="xl"
      >
        <form onSubmit={runAiGenerator} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#334155]">Vị trí ứng tuyển</label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Full-Stack Developer"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#334155]">Công ty (tùy chọn)</label>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Tên công ty"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#334155]">
              Đọc JD từ đường dẫn trang tuyển dụng (tùy chọn)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={jdUrl}
                onChange={(e) => setJdUrl(e.target.value)}
                placeholder="https://..."
                className="min-w-0 flex-1 rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                disabled={fetchingJdUrl || !jdUrl.trim()}
                onClick={fetchJdFromLink}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] disabled:opacity-40"
              >
                {fetchingJdUrl ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Globe size={13} />
                )}
                <span>Đọc từ link</span>
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#334155]">
              Mô tả tuyển dụng (JD) {!jdUrl.trim() ? '*' : ''}
            </label>
            <textarea
              required={!jdUrl.trim()}
              rows={6}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Dán nội dung mô tả công việc vào đây hoặc nhập link tuyển dụng ở trên..."
              className="w-full rounded-md border border-[#CBD5E1] p-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#334155]">
              GitHub Repositories cần đọc thêm (tùy chọn, mỗi dòng dạng owner/repo)
            </label>
            <textarea
              rows={2}
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="owner/repo"
              className="w-full rounded-md border border-[#CBD5E1] p-2.5 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#334155]">Bố cục A4</label>
              <select
                value={templateSlug}
                onChange={(e) => setTemplateSlug(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                {templates
                  .filter((t) => t.slug !== 'blank-canvas')
                  .map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#334155]">Ngôn ngữ</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'vi' | 'en')}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <AgentProgressCard
            active={generating}
            label="AI Agent đang tổng hợp và tạo CV..."
          />

          {progressLogs.length > 0 && (
            <div className="space-y-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-[11px] text-[#334155]">
              {progressLogs.map((log, i) => (
                <div key={i}>{log.detail}</div>
              ))}
            </div>
          )}

          {wizardError && (
            <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[#991B1B]">
              {wizardError}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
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
                onClick={() => setShowJdModal(false)}
                className="rounded-md border border-[#CBD5E1] px-4 py-2 text-xs font-medium text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
              >
                Hủy
              </button>
            )}
            <button
              type="submit"
              className="flex items-center gap-2 rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              {generating && <Loader2 size={13} className="animate-spin" />}
              {generating ? 'Chạy lại yêu cầu mới' : 'Tạo CV'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
