import React, { useEffect, useState } from 'react';
import { REPEATER_SOURCE_META, RepeaterDataSource } from '@cv-cms/shared';
import {
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AgentProgressCard } from '../../components/AgentProgressCard';
import { AppNavbar } from '../../components/AppNavbar';
import { AutoGrowTextarea } from '../../components/AutoGrowTextarea';
import {
  CollectionEntryForm,
  createBlankCollectionFields,
} from '../../components/CollectionEntryForm';
import { Modal } from '../../components/Modal';
import { TagListInput } from '../../components/TagListInput';
import { api } from '../../lib/api';
import { useAuthStore } from '../../stores/auth.store';
import { confirmAction } from '../../stores/confirm.store';
import { useToastStore } from '../../stores/toast.store';

interface EditingEntryState {
  source: RepeaterDataSource;
  entryId?: string;
  sourceRef?: string;
  entrySource?: 'manual' | 'github_mcp' | 'import';
  fields: Record<string, any>;
}

export const VaultPage: React.FC = () => {
  const { user, setUser } = useAuthStore();
  const showToast = useToastStore((s) => s.show);

  const [tab, setTab] = useState<'basics' | 'career' | 'projects'>('basics');
  const [profile, setProfile] = useState<any>(null);
  const [mcpStatus, setMcpStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // GitHub MCP Projects tab state (zero PAT input — uses server .env token)
  const [ghUsername, setGhUsername] = useState(user?.githubUsername || '');
  const [repoInput, setRepoInput] = useState('');
  const [syncingRepo, setSyncingRepo] = useState(false);
  const [reposList, setReposList] = useState<any[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [lastMcpReport, setLastMcpReport] = useState<{
    repo: string;
    tools: string[];
    contributorCommits: number;
    totalCommits: number;
  } | null>(null);

  // Reusable modal for adding/editing Experience, Education, or Project entries
  const [editingEntry, setEditingEntry] = useState<EditingEntryState | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, mRes] = await Promise.all([api.get('/profile'), api.get('/mcp/github/status')]);
      setProfile(pRes.data);
      setMcpStatus(mRes.data);
      const detectedUsername =
        mRes.data?.configuredUsername ||
        String(pRes.data?.basics?.github || '')
          .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
          .split('/')[0] ||
        '';
      if (detectedUsername) setGhUsername(detectedUsername);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getCollection = (key: string) =>
    (profile?.collections || []).find((c: any) => c.key === key) || {
      key,
      label: key,
      entries: [],
    };

  const getTagValues = (key: 'skills' | 'languages'): string[] =>
    getCollection(key)
      .entries.map((e: any) => String(e.fields?.name || e.fields?.label || e.fields?.value || ''))
      .filter(Boolean);

  const updateTagCollectionLocal = (key: 'skills' | 'languages', values: string[]) => {
    const label = key === 'skills' ? 'Kỹ năng' : 'Ngôn ngữ';
    const nextEntries = values.map((v, idx) => ({
      id: `${key}_${idx}_${v.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`,
      tags: [],
      source: 'manual',
      fields: { name: v },
    }));
    const existingCols = Array.isArray(profile.collections) ? [...profile.collections] : [];
    const colIdx = existingCols.findIndex((c: any) => c.key === key);
    if (colIdx >= 0) {
      existingCols[colIdx] = { ...existingCols[colIdx], entries: nextEntries };
    } else {
      existingCols.push({ key, label, entries: nextEntries });
    }
    setProfile({ ...profile, collections: existingCols });
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      const cleanGh = ghUsername.trim().replace(/^@/, '');
      const basicsToSave = {
        ...(profile.basics || {}),
        github: cleanGh ? `github.com/${cleanGh}` : profile.basics?.github || '',
      };

      const [{ data }] = await Promise.all([
        api.put('/profile', {
          basics: basicsToSave,
          collections: profile.collections,
        }),
        cleanGh
          ? api
            .patch('/auth/github-settings', { username: cleanGh })
            .then((res) => setUser(res.data))
            .catch(() => { })
          : Promise.resolve(),
      ]);

      setProfile(data);
      showToast({ variant: 'success', message: 'Đã lưu Hồ sơ gốc thành công.' });
    } catch (err: any) {
      showToast({
        variant: 'error',
        message: `Không thể lưu hồ sơ: ${err?.response?.data?.message || err.message}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const openCreateModal = (source: RepeaterDataSource) => {
    setEditingEntry({
      source,
      entrySource: 'manual',
      fields: createBlankCollectionFields(source),
    });
  };

  const openEditModal = (source: RepeaterDataSource, entry: any) => {
    setEditingEntry({
      source,
      entryId: entry.id,
      sourceRef: entry.sourceRef,
      entrySource: entry.source || 'manual',
      fields: JSON.parse(JSON.stringify(entry.fields || {})),
    });
  };

  const handleSaveEntryModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setSavingEntry(true);
    try {
      const { data } = await api.post(`/profile/collections/${editingEntry.source}/entries`, {
        id: editingEntry.entryId,
        source: editingEntry.entrySource || 'manual',
        sourceRef: editingEntry.sourceRef,
        collectionLabel: REPEATER_SOURCE_META[editingEntry.source].label,
        fields: editingEntry.fields,
      });
      setProfile(data.profile);
      setEditingEntry(null);
      showToast({
        variant: 'success',
        message: editingEntry.entryId ? 'Đã cập nhật mục trong Hồ sơ gốc.' : 'Đã thêm mục mới vào Hồ sơ gốc.',
      });
    } catch (err: any) {
      showToast({
        variant: 'error',
        message: `Lỗi lưu mục: ${err?.response?.data?.message || err.message}`,
      });
    } finally {
      setSavingEntry(false);
    }
  };

  const deleteEntry = async (colKey: string, entryId: string, entryTitle?: string) => {
    const ok = await confirmAction({
      title: 'Xóa mục khỏi Hồ sơ gốc?',
      description: `Mục "${entryTitle || entryId}" sẽ bị xóa khỏi Hồ sơ gốc.`,
      confirmLabel: 'Xóa mục',
      variant: 'danger',
    });
    if (!ok) return;
    const { data } = await api.delete(`/profile/collections/${colKey}/entries/${entryId}`);
    setProfile(data);
    showToast({ variant: 'success', message: 'Đã xóa mục khỏi Hồ sơ gốc.' });
  };

  const fetchGithubReposViaMcp = async () => {
    const cleanUser = ghUsername.trim().replace(/^@/, '');
    if (!cleanUser) {
      showToast({
        variant: 'warning',
        message: 'Vui lòng nhập GitHub username của bạn trước khi tải danh sách repo.',
      });
      return;
    }
    setLoadingRepos(true);
    try {
      await api
        .patch('/auth/github-settings', { username: cleanUser })
        .then((res) => setUser(res.data))
        .catch(() => { });
      const { data } = await api.get('/mcp/github/repos', { params: { username: cleanUser } });
      const list = Array.isArray(data) ? data : [];
      setReposList(list);
      if (list.length === 0) {
        showToast({
          variant: 'info',
          message: `Không tìm thấy public repo nào cho username "${cleanUser}". Bạn vẫn có thể dán trực tiếp link repo.`,
        });
      }
    } catch (err: any) {
      showToast({
        variant: 'error',
        message: `Lỗi GitHub MCP: ${err?.response?.data?.message || err.message}`,
      });
    } finally {
      setLoadingRepos(false);
    }
  };

  const syncRepoViaMcp = async (repoUrlOrSlug: string) => {
    const raw = repoUrlOrSlug.trim();
    if (!raw) return;

    const cleanUser = ghUsername.trim().replace(/^@/, '');
    setSyncingRepo(true);
    setLastMcpReport(null);
    try {
      if (cleanUser) {
        await api
          .patch('/auth/github-settings', { username: cleanUser })
          .then((res) => setUser(res.data))
          .catch(() => { });
      }

      const { data } = await api.post('/agent/sync-github-repo', {
        repoUrl: raw,
        username: cleanUser || undefined,
      });

      setLastMcpReport({
        repo: `${data.report?.owner}/${data.report?.repo}`,
        tools: data.report?.toolCallsExecuted || [],
        contributorCommits: data.report?.contributorCommits?.length || 0,
        totalCommits: data.report?.recentCommits?.length || 0,
      });
      setRepoInput('');
      await loadData();
      showToast({
        variant: 'success',
        message: `Đã phân tích và lưu dự án "${data.entry?.fields?.name || raw}" vào Hồ sơ gốc.`,
      });
    } catch (err: any) {
      showToast({
        variant: 'error',
        message: `Không thể phân tích repo: ${err?.response?.data?.message || err.message}`,
      });
    } finally {
      setSyncingRepo(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] text-xs text-[#64748B]">
        <Loader2 size={14} className="mr-2 animate-spin text-[#2563EB]" /> Đang tải...
      </div>
    );
  }

  const experiences = getCollection('experiences').entries || [];
  const educations = getCollection('educations').entries || [];
  const projects = getCollection('projects').entries || [];

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#0F172A]">
      <AppNavbar />

      <main className="mx-auto max-w-5xl px-6 py-9">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">Hồ sơ gốc & Kho dự án</h1>
            <p className="mt-1 text-xs text-[#64748B]">
              Lưu thông tin cá nhân, kinh nghiệm, học vấn và dự án GitHub tại một nơi để AI tự động
              chọn lọc và điền nhanh vào CV.
            </p>
          </div>
          {tab !== 'projects' && (
            <button
              onClick={saveProfile}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              Lưu thay đổi
            </button>
          )}
        </div>

        {/* 3 Clean Focused Tabs */}
        <div className="mb-6 flex gap-6 border-b border-[#E2E8F0] text-xs font-medium">
          {[
            { id: 'basics', label: 'Thông tin cá nhân' },
            {
              id: 'career',
              label: `Kinh nghiệm & Học vấn (${experiences.length + educations.length})`,
            },
            { id: 'projects', label: `Dự án & GitHub MCP (${projects.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`pb-2.5 transition ${tab === t.id
                ? 'border-b-2 border-[#2563EB] text-[#2563EB]'
                : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: THÔNG TIN CÁ NHÂN */}
        {tab === 'basics' && (
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <div className="grid gap-4 text-xs md:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-medium text-[#334155]">Họ và tên</label>
                <input
                  value={profile.basics?.fullName || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      basics: { ...profile.basics, fullName: e.target.value },
                    })
                  }
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium text-[#334155]">Chức danh</label>
                <input
                  value={profile.basics?.headline || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      basics: { ...profile.basics, headline: e.target.value },
                    })
                  }
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium text-[#334155]">Email</label>
                <input
                  value={profile.basics?.email?.value ?? ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      basics: {
                        ...profile.basics,
                        email: {
                          ...(profile.basics?.email || { sensitive: true, maskMode: 'partial' }),
                          value: e.target.value,
                        },
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium text-[#334155]">Số điện thoại</label>
                <input
                  value={profile.basics?.phone?.value ?? ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      basics: {
                        ...profile.basics,
                        phone: {
                          ...(profile.basics?.phone || { sensitive: true, maskMode: 'hide' }),
                          value: e.target.value,
                        },
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium text-[#334155]">Địa điểm</label>
                <input
                  value={profile.basics?.location || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      basics: { ...profile.basics, location: e.target.value },
                    })
                  }
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium text-[#334155]">
                  GitHub Username (để lọc đóng góp & quét repo)
                </label>
                <input
                  value={ghUsername}
                  onChange={(e) => setGhUsername(e.target.value)}
                  placeholder="vd: cocytus2812"
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1.5 block font-medium text-[#334155]">Giới thiệu bản thân</label>
                <AutoGrowTextarea
                  minHeight={96}
                  value={profile.basics?.summary || ''}
                  onChange={(val) =>
                    setProfile({
                      ...profile,
                      basics: { ...profile.basics, summary: val },
                    })
                  }
                  className="p-3 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: KINH NGHIỆM, HỌC VẤN, KỸ NĂNG & NGÔN NGỮ */}
        {tab === 'career' && (
          <div className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              {/* Kinh nghiệm làm việc */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-xs">
                <div className="mb-3.5 flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">Kinh nghiệm làm việc</h2>
                    <p className="text-[11px] text-[#64748B]">{experiences.length} mục đã lưu</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateModal('experiences')}
                    className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-[11px] font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                  >
                    <Plus size={12} /> Thêm
                  </button>
                </div>

                {experiences.length === 0 ? (
                  <p className="py-6 text-center text-[#94A3B8]">
                    Chưa có kinh nghiệm nào. Nhấn <strong>+ Thêm</strong> để nhập.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9]">
                    {experiences.map((entry: any) => (
                      <div key={entry.id} className="flex items-start justify-between gap-2 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[#0F172A]">
                            {entry.fields?.role || 'Chưa có chức vụ'}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#64748B]">
                            {[entry.fields?.company, entry.fields?.period]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                          {Array.isArray(entry.fields?.bullets) && entry.fields.bullets.length > 0 && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-[#475569]">
                              • {entry.fields.bullets[0]}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            title="Sửa"
                            onClick={() => openEditModal('experiences', entry)}
                            className="rounded p-1 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            title="Xóa"
                            onClick={() => deleteEntry('experiences', entry.id, entry.fields?.role)}
                            className="rounded p-1 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Học vấn */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-xs">
                <div className="mb-3.5 flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">Học vấn</h2>
                    <p className="text-[11px] text-[#64748B]">{educations.length} mục đã lưu</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateModal('educations')}
                    className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-[11px] font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                  >
                    <Plus size={12} /> Thêm
                  </button>
                </div>

                {educations.length === 0 ? (
                  <p className="py-6 text-center text-[#94A3B8]">
                    Chưa có thông tin học vấn. Nhấn <strong>+ Thêm</strong> để nhập.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9]">
                    {educations.map((entry: any) => (
                      <div key={entry.id} className="flex items-start justify-between gap-2 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[#0F172A]">
                            {entry.fields?.degree || 'Chưa có bằng cấp'}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#64748B]">
                            {[entry.fields?.school, entry.fields?.period]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                          {entry.fields?.details && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-[#475569]">
                              {entry.fields.details}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            title="Sửa"
                            onClick={() => openEditModal('educations', entry)}
                            className="rounded p-1 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            title="Xóa"
                            onClick={() => deleteEntry('educations', entry.id, entry.fields?.degree)}
                            className="rounded p-1 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Kỹ năng & Ngôn ngữ (reusing TagListInput) */}
            <div className="grid gap-5 md:grid-cols-2">
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-xs">
                <h2 className="mb-1 text-sm font-bold text-[#0F172A]">Kỹ năng chuyên môn</h2>
                <p className="mb-3 text-[11px] text-[#64748B]">
                  Nhập từng kỹ năng rồi nhấn Enter hoặc dấu phẩy (nhớ bấm Lưu thay đổi ở trên).
                </p>
                <TagListInput
                  values={getTagValues('skills')}
                  onChange={(vals) => updateTagCollectionLocal('skills', vals)}
                  placeholder="VD: TypeScript, React, NestJS, MongoDB..."
                />
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-xs">
                <h2 className="mb-1 text-sm font-bold text-[#0F172A]">Ngôn ngữ</h2>
                <p className="mb-3 text-[11px] text-[#64748B]">
                  Nhập ngoại ngữ & chứng chỉ rồi nhấn Enter (nhớ bấm Lưu thay đổi ở trên).
                </p>
                <TagListInput
                  values={getTagValues('languages')}
                  onChange={(vals) => updateTagCollectionLocal('languages', vals)}
                  placeholder="VD: Tiếng Anh (IELTS 7.5), Tiếng Nhật (N3)..."
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: DỰ ÁN & GITHUB MCP (Dedicated Projects Management Tab) */}
        {tab === 'projects' && (
          <div className="space-y-6">
            {/* GitHub MCP Quick Analyzer Card (no PAT input — uses .env server token) */}
            <div className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3.5">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                    <FolderGit2 size={16} className="text-[#2563EB]" />
                    Nhập nhanh dự án từ GitHub
                  </h2>
                  <p className="mt-1 text-[#64748B]">
                    Nhập GitHub username & dán link repo công khai — hệ thống tự đọc và lọc các đóng góp của bạn để tạo mô tả dự án chuẩn CV.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <label className="mb-1 block text-[11px] font-medium text-[#334155]">
                    GitHub Username của bạn
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      value={ghUsername}
                      onChange={(e) => setGhUsername(e.target.value)}
                      placeholder="vd: cocytus2812"
                      className="h-9 min-w-0 flex-1 rounded-md border border-[#CBD5E1] px-3 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={loadingRepos || !ghUsername.trim()}
                      onClick={fetchGithubReposViaMcp}
                      title="Tải danh sách public repo của username này"
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 font-medium text-[#334155] hover:border-[#2563EB] hover:text-[#1D4ED8] disabled:opacity-40"
                    >
                      {loadingRepos ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Search size={13} />
                      )}
                      <span>Tìm repo</span>
                    </button>
                  </div>
                </div>

                <div className="md:col-span-8">
                  <label className="mb-1 block text-[11px] font-medium text-[#334155]">
                    Link Repository GitHub (hoặc dạng owner/repo)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={repoInput}
                      onChange={(e) => setRepoInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && repoInput.trim() && !syncingRepo) {
                          e.preventDefault();
                          syncRepoViaMcp(repoInput);
                        }
                      }}
                      placeholder="https://github.com/username/ten-du-an"
                      className="h-9 min-w-0 flex-1 rounded-md border border-[#CBD5E1] px-3 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={syncingRepo || !repoInput.trim()}
                      onClick={() => syncRepoViaMcp(repoInput)}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-[#2563EB] px-4 font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-40"
                    >
                      {syncingRepo ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Sparkles size={13} />
                      )}
                      <span>Phân tích & Lưu</span>
                    </button>
                  </div>
                </div>
              </div>

              <AgentProgressCard
                active={syncingRepo}
                label="Đang phân tích mã nguồn & lịch sử đóng góp từ GitHub..."
              />

              {lastMcpReport && !syncingRepo && (
                <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-[11px] text-[#1E3A8A]">
                  <div className="font-semibold">
                    Đã phân tích xong <span className="font-mono">{lastMcpReport.repo}</span>
                    {lastMcpReport.contributorCommits > 0
                      ? ` · Đã lọc ${lastMcpReport.contributorCommits} commit đóng góp của bạn`
                      : lastMcpReport.totalCommits > 0
                        ? ` · Đã đọc ${lastMcpReport.totalCommits} commit gần nhất`
                        : ''}
                  </div>
                  {lastMcpReport.tools.length > 0 && (
                    <details className="mt-1.5">
                      <summary className="cursor-pointer text-[10.5px] font-medium text-[#1D4ED8] hover:underline">
                        Xem chi tiết {lastMcpReport.tools.length} bước kiểm tra mã nguồn
                      </summary>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {lastMcpReport.tools.map((t, i) => (
                          <span
                            key={i}
                            className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-[#1D4ED8]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              )}

              {reposList.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-semibold tracking-wider text-[#64748B] uppercase">
                    Kho mã nguồn tìm thấy ({reposList.length})
                  </div>
                  <div className="max-h-56 divide-y divide-[#F1F5F9] overflow-y-auto rounded-md border border-[#E2E8F0]">
                    {reposList.map((r) => (
                      <div
                        key={r.fullName}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#F8FAFC]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-mono font-semibold text-[#0F172A]">
                            {r.fullName}
                          </div>
                          <div className="truncate text-[11px] text-[#64748B]">
                            {r.language || 'Repository'} · {r.description || 'Chưa có mô tả'}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={syncingRepo}
                          onClick={() => syncRepoViaMcp(r.fullName)}
                          className="shrink-0 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] disabled:opacity-40"
                        >
                          Phân tích & Lưu
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Saved Projects List */}
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-xs">
              <div className="mb-4 flex items-center justify-between border-b border-[#F1F5F9] pb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Dự án đã lưu ({projects.length})
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    AI sẽ ưu tiên sử dụng các dự án này khi tạo CV từ JD hoặc khi bạn bấm “Lấy từ Hồ
                    sơ gốc” trong Editor.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateModal('projects')}
                  className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] px-3 py-1.5 text-[11px] font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                >
                  <Plus size={12} /> Thêm thủ công
                </button>
              </div>

              {projects.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] py-10 text-center text-[#64748B]">
                  Chưa có dự án nào. Dán link GitHub repo ở khung trên để phân tích tự động hoặc bấm{' '}
                  <strong>+ Thêm thủ công</strong>.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {projects.map((entry: any) => (
                    <div
                      key={entry.id}
                      className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[#0F172A]">
                                {entry.fields?.name || 'Dự án chưa đặt tên'}
                              </span>
                              {entry.fields?.period && (
                                <span className="text-[11px] text-[#64748B]">
                                  ({entry.fields.period})
                                </span>
                              )}
                            </div>
                            {entry.fields?.techStack && (
                              <div className="mt-1 text-[11px] font-medium text-[#2563EB]">
                                {entry.fields.techStack}
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              title="Chỉnh sửa dự án"
                              onClick={() => openEditModal('projects', entry)}
                              className="rounded p-1 text-[#64748B] hover:bg-white hover:text-[#2563EB]"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              title="Xóa dự án"
                              onClick={() => deleteEntry('projects', entry.id, entry.fields?.name)}
                              className="rounded p-1 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {Array.isArray(entry.fields?.bullets) && entry.fields.bullets.length > 0 && (
                          <ul className="mt-2.5 space-y-1 text-[11px] leading-relaxed text-[#334155]">
                            {entry.fields.bullets.slice(0, 3).map((b: string, i: number) => (
                              <li key={i} className="flex gap-1.5">
                                <span className="text-[#2563EB]">•</span>
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-[10.5px]">
                        {entry.source === 'github_mcp' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[#1D4ED8]">
                            <GitBranch size={10} /> GitHub MCP
                          </span>
                        ) : (
                          <span className="text-[#94A3B8]">Nhập thủ công</span>
                        )}
                        {entry.fields?.repoUrl && (
                          <a
                            href={entry.fields.repoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#475569] hover:text-[#2563EB]"
                          >
                            Xem repo <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Reusable Add/Edit Entry Modal (reusing Modal + CollectionEntryForm) */}
      <Modal
        open={Boolean(editingEntry)}
        onClose={() => !savingEntry && setEditingEntry(null)}
        closeDisabled={savingEntry}
        title={
          editingEntry
            ? `${editingEntry.entryId ? 'Chỉnh sửa' : 'Thêm'} ${REPEATER_SOURCE_META[editingEntry.source].label}`
            : ''
        }
        maxWidth="xl"
        footer={
          <div className="flex w-full justify-end gap-2">
            <button
              type="button"
              disabled={savingEntry}
              onClick={() => setEditingEntry(null)}
              className="rounded-md border border-[#CBD5E1] px-3.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={savingEntry}
              onClick={handleSaveEntryModal}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {savingEntry && <Loader2 size={13} className="animate-spin" />}
              Lưu vào Hồ sơ gốc
            </button>
          </div>
        }
      >
        {editingEntry && (
          <form onSubmit={handleSaveEntryModal}>
            <CollectionEntryForm
              source={editingEntry.source}
              fields={editingEntry.fields}
              showRepoUrl={editingEntry.source === 'projects'}
              onChangeField={(field, val) =>
                setEditingEntry((prev) =>
                  prev ? { ...prev, fields: { ...prev.fields, [field]: val } } : null,
                )
              }
            />
          </form>
        )}
      </Modal>
    </div>
  );
};
