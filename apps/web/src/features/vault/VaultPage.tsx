import React, { useEffect, useState } from 'react';
import { REPEATER_SOURCE_META, RepeaterDataSource } from '@cv-cms/shared';
import {
  Briefcase,
  Check,
  Code2,
  FolderGit2,
  Globe,
  GraduationCap,
  Languages,
  Link2,
  Loader2,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AppNavbar } from '../../components/AppNavbar';
import { AutoGrowTextarea } from '../../components/AutoGrowTextarea';
import {
  CollectionEntryForm,
  createBlankCollectionFields,
} from '../../components/CollectionEntryForm';
import { Modal } from '../../components/Modal';
import { QuickPickChips } from '../../components/QuickPickChips';
import { TagListInput } from '../../components/TagListInput';
import { api } from '../../lib/api';
import { confirmAction } from '../../stores/confirm.store';
import { useToastStore } from '../../stores/toast.store';
import { VaultCollectionTab } from './VaultCollectionTab';
import { VaultLanguagesTab } from './VaultLanguagesTab';
import { VaultProjectsTab } from './VaultProjectsTab';
import {
  HEADLINE_QUICK_PICKS,
  LOCATION_QUICK_PICKS,
  SKILL_SUGGESTION_GROUPS,
} from './vault-presets';

type VaultTabId =
  | 'general'
  | 'contact'
  | 'experiences'
  | 'projects'
  | 'educations'
  | 'skills'
  | 'languages';

interface EditingEntryState {
  source: RepeaterDataSource;
  entryId?: string;
  sourceRef?: string;
  entrySource?: 'manual' | 'github' | 'import';
  fields: Record<string, any>;
}

function extractGithubUsername(raw: string | undefined): string {
  return String(raw || '')
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^github\.com\//i, '')
    .replace(/^@/, '')
    .split('/')[0] || '';
}

export const VaultPage: React.FC = () => {
  const showToast = useToastStore((s) => s.show);

  const [tab, setTab] = useState<VaultTabId>('general');
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  // GitHub Playwright Projects state
  const [ghUsername, setGhUsername] = useState('');
  const [repoInput, setRepoInput] = useState('');
  const [syncingRepo, setSyncingRepo] = useState(false);
  const [reposList, setReposList] = useState<any[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [lastSyncReport, setLastSyncReport] = useState<{
    repo: string;
    steps: string[];
    contributorCommits: number;
    totalCommits: number;
  } | null>(null);

  // Reusable add/edit modal for Experiences, Educations, Projects
  const [editingEntry, setEditingEntry] = useState<EditingEntryState | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/profile');
      setProfile(data);
      setGhUsername(extractGithubUsername(data?.basics?.github));
      setDirty(false);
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

  const updateBasicsLocal = (patch: Record<string, any>) => {
    setProfile((prev: any) => ({
      ...prev,
      basics: { ...(prev?.basics || {}), ...patch },
    }));
    setDirty(true);
  };

  const updateTagCollectionLocal = (key: 'skills' | 'languages', values: string[]) => {
    const label = key === 'skills' ? 'Kỹ năng' : 'Ngôn ngữ';
    const nextEntries = values.map((v, idx) => ({
      id: `${key}_${idx}_${v.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`,
      tags: [],
      source: 'manual',
      fields: { name: v },
    }));
    setProfile((prev: any) => {
      const existingCols = Array.isArray(prev?.collections) ? [...prev.collections] : [];
      const colIdx = existingCols.findIndex((c: any) => c.key === key);
      if (colIdx >= 0) {
        existingCols[colIdx] = { ...existingCols[colIdx], entries: nextEntries };
      } else {
        existingCols.push({ key, label, entries: nextEntries });
      }
      return { ...prev, collections: existingCols };
    });
    setDirty(true);
  };

  const persistGithubUsernameToProfile = async (cleanUser: string) => {
    if (!cleanUser || !profile) return;
    const expected = `github.com/${cleanUser}`;
    if (profile.basics?.github === expected) return;
    try {
      const { data } = await api.put('/profile', {
        basics: { ...(profile.basics || {}), github: expected },
        collections: profile.collections,
      });
      setProfile(data);
    } catch {
      // Non-blocking helper
    }
  };

  const saveProfile = async () => {
    if (!profile || saving) return;
    setSaving(true);
    try {
      const cleanGh = extractGithubUsername(ghUsername);
      const basicsToSave = {
        ...(profile.basics || {}),
        github: cleanGh ? `github.com/${cleanGh}` : '',
      };

      const { data } = await api.put('/profile', {
        basics: basicsToSave,
        collections: profile.collections,
      });

      setProfile(data);
      setGhUsername(extractGithubUsername(data?.basics?.github));
      setDirty(false);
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
      setProfile((prev: any) => ({
        ...data.profile,
        // Preserve any unsaved local edits in basics/tags while updating collections
        basics: dirty && prev?.basics ? prev.basics : data.profile.basics,
      }));
      setEditingEntry(null);
      showToast({
        variant: 'success',
        message: editingEntry.entryId
          ? 'Đã cập nhật mục trong Hồ sơ gốc.'
          : 'Đã thêm mục mới vào Hồ sơ gốc.',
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
    setProfile((prev: any) => ({
      ...data,
      basics: dirty && prev?.basics ? prev.basics : data.basics,
    }));
    showToast({ variant: 'success', message: 'Đã xóa mục khỏi Hồ sơ gốc.' });
  };

  const fetchGithubRepos = async () => {
    const cleanUser = extractGithubUsername(ghUsername);
    if (!cleanUser) {
      showToast({
        variant: 'warning',
        message: 'Vui lòng nhập GitHub username của bạn trước khi tải danh sách repo.',
      });
      return;
    }
    setLoadingRepos(true);
    try {
      await persistGithubUsernameToProfile(cleanUser);
      const { data } = await api.get('/web-reader/github/repos', {
        params: { username: cleanUser },
      });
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
        message: `Không thể tải repo từ GitHub: ${err?.response?.data?.message || err.message}`,
      });
    } finally {
      setLoadingRepos(false);
    }
  };

  const syncRepoViaPlaywright = async (repoUrlOrSlug: string) => {
    const raw = repoUrlOrSlug.trim();
    if (!raw) return;

    const cleanUser = extractGithubUsername(ghUsername);
    setSyncingRepo(true);
    setLastSyncReport(null);
    try {
      if (cleanUser) {
        await persistGithubUsernameToProfile(cleanUser);
      }

      const { data } = await api.post('/agent/sync-github-repo', {
        repoUrl: raw,
        username: cleanUser || undefined,
      });

      setLastSyncReport({
        repo: `${data.report?.owner}/${data.report?.repo}`,
        steps: data.report?.stepsExecuted || [],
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
        <Loader2 size={14} className="mr-2 animate-spin text-[#2563EB]" /> Đang tải Hồ sơ gốc...
      </div>
    );
  }

  const experiences = getCollection('experiences').entries || [];
  const educations = getCollection('educations').entries || [];
  const projects = getCollection('projects').entries || [];
  const skills = getTagValues('skills');
  const languages = getTagValues('languages');

  const hasGeneral = Boolean(
    profile.basics?.fullName?.trim() &&
      (profile.basics?.headline?.trim() || profile.basics?.summary?.trim()),
  );
  const hasContact = Boolean(
    profile.basics?.email?.value?.trim() ||
      profile.basics?.phone?.value?.trim() ||
      ghUsername.trim() ||
      profile.basics?.linkedin?.trim(),
  );

  const completedSections = [
    hasGeneral,
    hasContact,
    experiences.length > 0,
    projects.length > 0,
    educations.length > 0,
    skills.length > 0,
    languages.length > 0,
  ].filter(Boolean).length;
  const totalSections = 7;

  const navGroups: Array<{
    title: string;
    items: Array<{
      id: VaultTabId;
      label: string;
      icon: React.ComponentType<{ size?: number; className?: string }>;
      count?: number;
      filled?: boolean;
    }>;
  }> = [
    {
      title: 'Hồ sơ cá nhân',
      items: [
        { id: 'general', label: 'Thông tin chung', icon: User, filled: hasGeneral },
        { id: 'contact', label: 'Liên hệ & MXH', icon: Link2, filled: hasContact },
      ],
    },
    {
      title: 'Năng lực & Kinh nghiệm',
      items: [
        { id: 'experiences', label: 'Kinh nghiệm làm việc', icon: Briefcase, count: experiences.length },
        { id: 'projects', label: 'Dự án & GitHub', icon: FolderGit2, count: projects.length },
        { id: 'educations', label: 'Học vấn', icon: GraduationCap, count: educations.length },
        { id: 'skills', label: 'Kỹ năng chuyên môn', icon: Code2, count: skills.length },
        { id: 'languages', label: 'Ngôn ngữ', icon: Languages, count: languages.length },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#0F172A]">
      <AppNavbar />

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Top Settings Header Bar */}
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-[#0F172A]">Hồ sơ gốc & Kho dự án</h1>
              {saving ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                  <Loader2 size={10} className="animate-spin" /> Đang lưu
                </span>
              ) : dirty ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-medium text-[#B45309]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" /> Chưa lưu
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-medium text-[#15803D]">
                  <Check size={11} /> Đã lưu
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Nguồn dữ liệu chuẩn cho mọi CV — AI Agent sẽ tự động lấy thông tin từ đây khi bạn dựng CV mới.
            </p>
          </div>

          <div className="flex items-center gap-4">
            {/* Compact Profile Completeness Indicator */}
            <div className="hidden items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 sm:flex">
              <div className="text-[11px] text-[#64748B]">
                Hoàn thiện:{' '}
                <span className="font-semibold text-[#0F172A]">
                  {completedSections}/{totalSections}
                </span>
              </div>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-all"
                  style={{ width: `${Math.round((completedSections / totalSections) * 100)}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={saveProfile}
              disabled={saving || !dirty}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition ${
                saving
                  ? 'bg-[#2563EB]/80 text-white'
                  : dirty
                    ? 'bg-[#2563EB] text-white shadow-xs hover:bg-[#1D4ED8]'
                    : 'border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
              }`}
            >
              {saving ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  Đang lưu...
                </>
              ) : dirty ? (
                <>
                  <Save size={13} />
                  Lưu thay đổi
                </>
              ) : (
                <>
                  <Check size={13} />
                  Đã lưu
                </>
              )}
            </button>
          </div>
        </div>

        {/* GitHub-Settings 2-Column Layout */}
        <div className="flex flex-col gap-7 md:flex-row md:items-start">
          {/* Left Vertical Settings Navigation Tree */}
          <aside className="w-full shrink-0 md:sticky md:top-6 md:w-60">
            <nav aria-label="Danh mục Hồ sơ gốc" className="space-y-5">
              {navGroups.map((group, gIdx) => (
                <div key={group.title} className={gIdx > 0 ? 'border-t border-[#E2E8F0] pt-4' : ''}>
                  <div className="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-wider text-[#64748B] uppercase">
                    {group.title}
                  </div>
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setTab(item.id)}
                            className={`relative flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition ${
                              active
                                ? 'bg-white font-semibold text-[#0F172A] shadow-2xs ring-1 ring-[#E2E8F0]'
                                : 'font-medium text-[#475569] hover:bg-[#E2E8F0]/55 hover:text-[#0F172A]'
                            }`}
                          >
                            {active && (
                              <span className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r bg-[#2563EB]" />
                            )}
                            <span className="flex min-w-0 items-center gap-2.5">
                              <Icon
                                size={15}
                                className={active ? 'shrink-0 text-[#2563EB]' : 'shrink-0 text-[#64748B]'}
                              />
                              <span className="truncate">{item.label}</span>
                            </span>

                            {item.count !== undefined ? (
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                  active
                                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                    : item.count > 0
                                      ? 'bg-[#E2E8F0]/80 text-[#334155]'
                                      : 'bg-transparent text-[#94A3B8]'
                                }`}
                              >
                                {item.count}
                              </span>
                            ) : item.filled ? (
                              <span
                                title="Đã điền thông tin"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E]"
                              />
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          {/* Right Focused Content Pane */}
          <section className="min-w-0 flex-1">
            {/* TAB 1: THÔNG TIN CHUNG */}
            {tab === 'general' && (
              <div className="space-y-5">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
                    <User size={17} className="text-[#2563EB]" />
                    <span>Thông tin chung</span>
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Thông tin cơ bản xuất hiện ở phần tiêu đề CV. Chọn nhanh các thẻ gợi ý hoặc nhập tự do theo nhu cầu.
                  </p>
                </div>

                <div className="space-y-5 rounded-lg border border-[#E2E8F0] bg-white p-6 text-xs shadow-2xs">
                  <div>
                    <label className="mb-1.5 block font-semibold text-[#334155]">Họ và tên</label>
                    <input
                      value={profile.basics?.fullName || ''}
                      onChange={(e) => updateBasicsLocal({ fullName: e.target.value })}
                      placeholder="VD: Nguyễn Minh Anh"
                      className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none sm:max-w-md"
                    />
                  </div>

                  <div className="border-t border-[#F1F5F9] pt-5">
                    <label className="mb-1.5 block font-semibold text-[#334155]">
                      Chức danh / Vị trí mục tiêu
                    </label>
                    <input
                      value={profile.basics?.headline || ''}
                      onChange={(e) => updateBasicsLocal({ headline: e.target.value })}
                      placeholder="VD: Full-Stack Developer"
                      className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none sm:max-w-md"
                    />
                    <QuickPickChips
                      label="Chức danh phổ biến"
                      options={HEADLINE_QUICK_PICKS}
                      value={profile.basics?.headline || ''}
                      onSelect={(val) => updateBasicsLocal({ headline: val })}
                    />
                  </div>

                  <div className="border-t border-[#F1F5F9] pt-5">
                    <label className="mb-1.5 block font-semibold text-[#334155]">Địa điểm</label>
                    <input
                      value={profile.basics?.location || ''}
                      onChange={(e) => updateBasicsLocal({ location: e.target.value })}
                      placeholder="VD: TP. Hồ Chí Minh, Việt Nam"
                      className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none sm:max-w-md"
                    />
                    <QuickPickChips
                      label="Khu vực phổ biến"
                      options={LOCATION_QUICK_PICKS}
                      value={profile.basics?.location || ''}
                      onSelect={(val) => updateBasicsLocal({ location: val })}
                    />
                  </div>

                  <div className="border-t border-[#F1F5F9] pt-5">
                    <label className="mb-1.5 block font-semibold text-[#334155]">
                      Giới thiệu bản thân
                    </label>
                    <AutoGrowTextarea
                      minHeight={104}
                      value={profile.basics?.summary || ''}
                      onChange={(val) => updateBasicsLocal({ summary: val })}
                      placeholder="Tóm tắt ngắn gọn thế mạnh, số năm kinh nghiệm và mục tiêu nghề nghiệp của bạn..."
                      className="p-3 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: LIÊN HỆ & MẠNG XÃ HỘI */}
            {tab === 'contact' && (
              <div className="space-y-5">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
                    <Link2 size={17} className="text-[#2563EB]" />
                    <span>Liên hệ & Mạng xã hội</span>
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Quản lý thông tin liên lạc, quyền riêng tư khi chia sẻ CV công khai và các liên kết hồ sơ kỹ thuật.
                  </p>
                </div>

                <div className="space-y-5 rounded-lg border border-[#E2E8F0] bg-white p-6 text-xs shadow-2xs">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#334155]">
                        <Mail size={13} className="text-[#64748B]" /> Email liên hệ
                      </label>
                      <input
                        type="email"
                        value={profile.basics?.email?.value ?? ''}
                        onChange={(e) =>
                          updateBasicsLocal({
                            email: {
                              ...(profile.basics?.email || { sensitive: true, maskMode: 'partial' }),
                              value: e.target.value,
                            },
                          })
                        }
                        placeholder="ten.ban@gmail.com"
                        className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      />
                      <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#64748B]">
                        <input
                          type="checkbox"
                          checked={Boolean(profile.basics?.email?.sensitive)}
                          onChange={(e) =>
                            updateBasicsLocal({
                              email: {
                                ...(profile.basics?.email || { value: '', maskMode: 'partial' }),
                                sensitive: e.target.checked,
                              },
                            })
                          }
                          className="rounded border-[#CBD5E1] text-[#2563EB]"
                        />
                        <ShieldCheck size={12} className="text-[#2563EB]" />
                        Che bớt khi chia sẻ CV công khai
                      </label>
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#334155]">
                        <Phone size={13} className="text-[#64748B]" /> Số điện thoại
                      </label>
                      <input
                        value={profile.basics?.phone?.value ?? ''}
                        onChange={(e) =>
                          updateBasicsLocal({
                            phone: {
                              ...(profile.basics?.phone || { sensitive: true, maskMode: 'hide' }),
                              value: e.target.value,
                            },
                          })
                        }
                        placeholder="0901 234 567"
                        className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      />
                      <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#64748B]">
                        <input
                          type="checkbox"
                          checked={Boolean(profile.basics?.phone?.sensitive)}
                          onChange={(e) =>
                            updateBasicsLocal({
                              phone: {
                                ...(profile.basics?.phone || { value: '', maskMode: 'hide' }),
                                sensitive: e.target.checked,
                              },
                            })
                          }
                          className="rounded border-[#CBD5E1] text-[#2563EB]"
                        />
                        <ShieldCheck size={12} className="text-[#2563EB]" />
                        Ẩn số điện thoại khi công khai
                      </label>
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-[#F1F5F9] pt-5">
                    <div>
                      <label className="mb-1.5 block font-semibold text-[#334155]">
                        GitHub Username
                      </label>
                      <div className="flex h-9.5 overflow-hidden rounded-md border border-[#CBD5E1] focus-within:border-[#2563EB] sm:max-w-md">
                        <span className="flex items-center border-r border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-xs text-[#64748B]">
                          github.com/
                        </span>
                        <input
                          value={ghUsername}
                          onChange={(e) => {
                            const val = e.target.value;
                            setGhUsername(val);
                            const clean = extractGithubUsername(val);
                            updateBasicsLocal({ github: clean ? `github.com/${clean}` : '' });
                          }}
                          placeholder="username"
                          className="min-w-0 flex-1 px-3 font-mono text-xs text-[#0F172A] focus:outline-none"
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-[#94A3B8]">
                        Dùng để lọc chính xác commit đóng góp của bạn khi quét kho mã nguồn ở tab Dự án.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block font-semibold text-[#334155]">LinkedIn</label>
                        <input
                          value={profile.basics?.linkedin || ''}
                          onChange={(e) => updateBasicsLocal({ linkedin: e.target.value })}
                          placeholder="linkedin.com/in/ten-cua-ban"
                          className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#334155]">
                          <Globe size={13} className="text-[#64748B]" /> Website / Portfolio
                        </label>
                        <input
                          value={profile.basics?.website || ''}
                          onChange={(e) => updateBasicsLocal({ website: e.target.value })}
                          placeholder="https://portfolio.dev"
                          className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: KINH NGHIỆM LÀM VIỆC */}
            {tab === 'experiences' && (
              <VaultCollectionTab
                kind="experiences"
                entries={experiences}
                onCreate={() => openCreateModal('experiences')}
                onEdit={(entry) => openEditModal('experiences', entry)}
                onDelete={(id, title) => deleteEntry('experiences', id, title)}
              />
            )}

            {/* TAB 4: DỰ ÁN CÁ NHÂN & GITHUB */}
            {tab === 'projects' && (
              <VaultProjectsTab
                projects={projects}
                ghUsername={ghUsername}
                onChangeGhUsername={(val) => setGhUsername(val)}
                repoInput={repoInput}
                onChangeRepoInput={(val) => setRepoInput(val)}
                loadingRepos={loadingRepos}
                syncingRepo={syncingRepo}
                reposList={reposList}
                lastSyncReport={lastSyncReport}
                onFetchRepos={fetchGithubRepos}
                onSyncRepo={syncRepoViaPlaywright}
                onCreateManual={() => openCreateModal('projects')}
                onEditProject={(entry) => openEditModal('projects', entry)}
                onDeleteProject={(id, name) => deleteEntry('projects', id, name)}
              />
            )}

            {/* TAB 5: HỌC VẤN */}
            {tab === 'educations' && (
              <VaultCollectionTab
                kind="educations"
                entries={educations}
                onCreate={() => openCreateModal('educations')}
                onEdit={(entry) => openEditModal('educations', entry)}
                onDelete={(id, title) => deleteEntry('educations', id, title)}
              />
            )}

            {/* TAB 6: KỸ NĂNG CHUYÊN MÔN */}
            {tab === 'skills' && (
              <div className="space-y-5">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
                    <Code2 size={17} className="text-[#2563EB]" />
                    <span>Kỹ năng chuyên môn</span>
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Chọn nhanh các công nghệ và kỹ năng theo nhóm bên dưới hoặc gõ thêm kỹ năng riêng của bạn.
                  </p>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-2xs">
                  <TagListInput
                    values={skills}
                    onChange={(vals) => updateTagCollectionLocal('skills', vals)}
                    placeholder="Gõ thêm kỹ năng rồi nhấn Enter hoặc dấu phẩy..."
                    suggestionGroups={SKILL_SUGGESTION_GROUPS}
                    suggestionHeading="Chọn nhanh theo nhóm kỹ năng"
                  />
                </div>
              </div>
            )}

            {/* TAB 7: NGÔN NGỮ */}
            {tab === 'languages' && (
              <VaultLanguagesTab
                values={languages}
                onChange={(vals) => updateTagCollectionLocal('languages', vals)}
              />
            )}
          </section>
        </div>
      </main>

      {/* Shared Add/Edit Collection Entry Modal */}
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
