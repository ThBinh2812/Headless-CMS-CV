import React, { useEffect, useState } from 'react';
import {
  CareerIndustryId,
  getCareerIndustry,
  REPEATER_SOURCE_META,
  RepeaterDataSource,
} from '@cv-cms/shared';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Code2,
  FolderGit2,
  GraduationCap,
  Languages,
  Link2,
  Loader2,
  Save,
  User,
} from 'lucide-react';
import { AppNavbar } from '../../components/AppNavbar';
import {
  CollectionEntryForm,
  createBlankCollectionFields,
} from '../../components/CollectionEntryForm';
import { SlideDrawer } from '../../components/SlideDrawer';
import { TagListInput } from '../../components/TagListInput';
import { UnsavedChangesBar } from '../../components/UnsavedChangesBar';
import { api } from '../../lib/api';
import { confirmAction } from '../../stores/confirm.store';
import { useToastStore } from '../../stores/toast.store';
import { VaultCollectionTab } from './VaultCollectionTab';
import { VaultContactTab } from './VaultContactTab';
import { VaultGeneralTab } from './VaultGeneralTab';
import { VaultLanguagesTab } from './VaultLanguagesTab';
import { VaultProjectsTab } from './VaultProjectsTab';
import {
  getSkillGroupsForIndustry,
  INDUSTRY_ACHIEVEMENT_CHIPS,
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
  return (
    String(raw || '')
      .trim()
      .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
      .replace(/^github\.com\//i, '')
      .replace(/^@/, '')
      .split('/')[0] || ''
  );
}

function computeProfileEditableFingerprint(prof: any): string {
  if (!prof) return '';
  const getList = (key: string) => {
    const col = (prof.collections || []).find((c: any) => c.key === key);
    return (col?.entries || [])
      .map((e: any) => String(e.fields?.name || e.fields?.label || e.fields?.value || '').trim())
      .filter(Boolean);
  };
  return JSON.stringify(
    {
      basics: prof.basics || {},
      skills: getList('skills'),
      languages: getList('languages'),
    },
    (_k, v) => (v === '' ? undefined : v),
  );
}

export const VaultPage: React.FC = () => {
  const showToast = useToastStore((s) => s.show);

  const [tab, setTab] = useState<VaultTabId>('general');
  const [profile, setProfile] = useState<any>(null);
  const [savedProfileSnapshot, setSavedProfileSnapshot] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const dirty = Boolean(
    profile &&
      savedProfileSnapshot &&
      computeProfileEditableFingerprint(profile) !==
        computeProfileEditableFingerprint(savedProfileSnapshot),
  );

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

  // Reusable Slide-over Drawer + 2-Step Wizard for Experiences, Educations, Projects
  const [editingEntry, setEditingEntry] = useState<EditingEntryState | null>(null);
  const [drawerStep, setDrawerStep] = useState<0 | 1>(0);
  const [savingEntry, setSavingEntry] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/profile');
      setProfile(data);
      setSavedProfileSnapshot(JSON.parse(JSON.stringify(data)));
      setGhUsername(extractGithubUsername(data?.basics?.github));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const discardUnsavedChanges = () => {
    if (!savedProfileSnapshot) return;
    const restored = JSON.parse(JSON.stringify(savedProfileSnapshot));
    setProfile((prev: any) => {
      if (!prev) return restored;
      // Keep any collection entries added/edited directly via Drawer while restoring basics, skills, languages
      const preservedCols = (prev.collections || []).map((c: any) => {
        if (c.key === 'skills' || c.key === 'languages') {
          const savedCol = (restored.collections || []).find((sc: any) => sc.key === c.key);
          return savedCol || { ...c, entries: [] };
        }
        return c;
      });
      return {
        ...prev,
        basics: restored.basics,
        collections: preservedCols,
      };
    });
    setGhUsername(extractGithubUsername(restored?.basics?.github));
    showToast({ variant: 'info', message: 'Đã hoàn tác các thay đổi chưa lưu.' });
  };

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
  };

  const handleChangeGithubUsername = (val: string) => {
    setGhUsername(val);
    const clean = extractGithubUsername(val);
    updateBasicsLocal({ github: clean ? `github.com/${clean}` : '' });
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
      setSavedProfileSnapshot(JSON.parse(JSON.stringify(data)));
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
      setSavedProfileSnapshot(JSON.parse(JSON.stringify(data)));
      setGhUsername(extractGithubUsername(data?.basics?.github));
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

  const openCreateDrawer = (source: RepeaterDataSource) => {
    setDrawerStep(0);
    setEditingEntry({
      source,
      entrySource: 'manual',
      fields: createBlankCollectionFields(source),
    });
  };

  const openEditDrawer = (source: RepeaterDataSource, entry: any) => {
    setDrawerStep(0);
    setEditingEntry({
      source,
      entryId: entry.id,
      sourceRef: entry.sourceRef,
      entrySource: entry.source || 'manual',
      fields: JSON.parse(JSON.stringify(entry.fields || {})),
    });
  };

  const handleSaveEntryDrawer = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingEntry || savingEntry) return;
    setSavingEntry(true);
    try {
      const { data } = await api.post(`/profile/collections/${editingEntry.source}/entries`, {
        id: editingEntry.entryId,
        source: editingEntry.entrySource || 'manual',
        sourceRef: editingEntry.sourceRef,
        collectionLabel: REPEATER_SOURCE_META[editingEntry.source].label,
        fields: editingEntry.fields,
      });
      const mergePreservingUnsaved = (serverProfile: any) => (prev: any) => {
        if (!dirty || !prev) return serverProfile;
        const mergedCols = (serverProfile.collections || []).map((col: any) => {
          if (col.key === 'skills' || col.key === 'languages') {
            const localCol = (prev.collections || []).find((c: any) => c.key === col.key);
            return localCol || col;
          }
          return col;
        });
        return {
          ...serverProfile,
          basics: prev.basics || serverProfile.basics,
          collections: mergedCols,
        };
      };
      setProfile(mergePreservingUnsaved(data.profile));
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (dirty && !saving) {
          void saveProfile();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] text-xs text-[#64748B]">
        <Loader2 size={14} className="mr-2 animate-spin text-[#2563EB]" /> Đang tải Hồ sơ gốc...
      </div>
    );
  }

  const industryMeta = getCareerIndustry(profile.basics?.industry);
  const industryId: CareerIndustryId = industryMeta.id;
  const skillGroups = getSkillGroupsForIndustry(industryId);
  const achievementChips =
    INDUSTRY_ACHIEVEMENT_CHIPS[industryId] || INDUSTRY_ACHIEVEMENT_CHIPS.general;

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
      profile.basics?.linkedin?.trim() ||
      profile.basics?.website?.trim(),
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
        {
          id: 'projects',
          label: industryMeta.projectTabLabel,
          icon: FolderGit2,
          count: projects.length,
        },
        { id: 'educations', label: 'Học vấn', icon: GraduationCap, count: educations.length },
        { id: 'skills', label: 'Kỹ năng chuyên môn', icon: Code2, count: skills.length },
        { id: 'languages', label: 'Ngôn ngữ', icon: Languages, count: languages.length },
      ],
    },
  ];

  const drawerSteps = editingEntry
    ? [
        {
          id: 'meta',
          label: 'Bước 1 · Thông tin chính',
          description:
            editingEntry.source === 'experiences'
              ? 'Chức vụ, công ty, thời gian'
              : editingEntry.source === 'projects'
                ? 'Tên dự án, công cụ, liên kết'
                : 'Bằng cấp, trường, thời gian',
        },
        {
          id: 'details',
          label: 'Bước 2 · Thành tích & Xem trước',
          description:
            editingEntry.source === 'educations'
              ? 'GPA, học bổng, thành tích'
              : 'Gạch đầu dòng nổi bật & preview',
        },
      ]
    : undefined;

  const drawerIcon = editingEntry ? (
    editingEntry.source === 'experiences' ? (
      <Briefcase size={16} />
    ) : editingEntry.source === 'projects' ? (
      <FolderGit2 size={16} />
    ) : (
      <GraduationCap size={16} />
    )
  ) : undefined;

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#0F172A]">
      <AppNavbar />

      <main className="mx-auto max-w-6xl px-6 pt-8 pb-24">
        {/* Top Settings Header Bar */}
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-[#0F172A]">Hồ sơ gốc</h1>
              <span className="inline-flex items-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                {industryMeta.shortLabel}
              </span>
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
              Nguồn dữ liệu chuẩn đa lĩnh vực cho mọi CV — Trợ lý AI sẽ tự động chọn lọc thông tin thật từ đây khi dựng CV mới.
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

        {/* Preserved GitHub-Settings 2-Column Layout */}
        <div className="flex flex-col gap-7 md:flex-row md:items-start">
          {/* Left Vertical Settings Navigation Tree (Preserved as requested) */}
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
                                className={
                                  active ? 'shrink-0 text-[#2563EB]' : 'shrink-0 text-[#64748B]'
                                }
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
            {tab === 'general' && (
              <VaultGeneralTab
                basics={profile.basics || {}}
                industryId={industryId}
                onUpdateBasics={updateBasicsLocal}
              />
            )}

            {tab === 'contact' && (
              <VaultContactTab
                basics={profile.basics || {}}
                industryId={industryId}
                ghUsername={ghUsername}
                onChangeGhUsername={handleChangeGithubUsername}
                onUpdateBasics={updateBasicsLocal}
              />
            )}

            {tab === 'experiences' && (
              <VaultCollectionTab
                kind="experiences"
                entries={experiences}
                onCreate={() => openCreateDrawer('experiences')}
                onEdit={(entry) => openEditDrawer('experiences', entry)}
                onDelete={(id, title) => deleteEntry('experiences', id, title)}
              />
            )}

            {tab === 'projects' && (
              <VaultProjectsTab
                industryId={industryId}
                projects={projects}
                ghUsername={ghUsername}
                onChangeGhUsername={handleChangeGithubUsername}
                repoInput={repoInput}
                onChangeRepoInput={(val) => setRepoInput(val)}
                loadingRepos={loadingRepos}
                syncingRepo={syncingRepo}
                reposList={reposList}
                lastSyncReport={lastSyncReport}
                onFetchRepos={fetchGithubRepos}
                onSyncRepo={syncRepoViaPlaywright}
                onCreateManual={() => openCreateDrawer('projects')}
                onEditProject={(entry) => openEditDrawer('projects', entry)}
                onDeleteProject={(id, name) => deleteEntry('projects', id, name)}
              />
            )}

            {tab === 'educations' && (
              <VaultCollectionTab
                kind="educations"
                entries={educations}
                onCreate={() => openCreateDrawer('educations')}
                onEdit={(entry) => openEditDrawer('educations', entry)}
                onDelete={(id, title) => deleteEntry('educations', id, title)}
              />
            )}

            {tab === 'skills' && (
              <div className="space-y-5">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
                    <Code2 size={17} className="text-[#2563EB]" />
                    <span>Kỹ năng chuyên môn</span>
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Các nhóm kỹ năng gợi ý đã được ưu tiên sắp xếp theo lĩnh vực{' '}
                    <strong className="text-[#0F172A]">{industryMeta.label}</strong> — bạn vẫn có thể chọn từ nhóm khác hoặc tự nhập thêm.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-xs shadow-2xs">
                  <TagListInput
                    values={skills}
                    onChange={(vals) => updateTagCollectionLocal('skills', vals)}
                    placeholder="Gõ thêm kỹ năng rồi nhấn Enter hoặc dấu phẩy..."
                    suggestionGroups={skillGroups}
                    suggestionHeading="Chọn nhanh theo nhóm kỹ năng"
                  />
                </div>
              </div>
            )}

            {tab === 'languages' && (
              <VaultLanguagesTab
                values={languages}
                onChange={(vals) => updateTagCollectionLocal('languages', vals)}
              />
            )}
          </section>
        </div>
      </main>

      {/* Sticky bottom notification bar whenever local edits haven't been saved */}
      <UnsavedChangesBar
        visible={dirty}
        saving={saving}
        message="Bạn có thay đổi trong Hồ sơ gốc chưa được lưu"
        onSave={saveProfile}
        onDiscard={discardUnsavedChanges}
      />

      {/* Slide-over Right Drawer with 2-Step Guided Form for Experiences / Projects / Educations */}
      <SlideDrawer
        open={Boolean(editingEntry)}
        onClose={() => !savingEntry && setEditingEntry(null)}
        closeDisabled={savingEntry}
        size="xl"
        icon={drawerIcon}
        title={
          editingEntry
            ? `${editingEntry.entryId ? 'Chỉnh sửa' : 'Thêm'} ${
                editingEntry.source === 'projects'
                  ? industryMeta.projectTabLabel
                  : REPEATER_SOURCE_META[editingEntry.source].label
              }`
            : ''
        }
        subtitle={`Điền gọn từng bước — biểu mẫu đã tự động tối ưu gợi ý cho ngành ${industryMeta.shortLabel}.`}
        steps={drawerSteps}
        currentStep={drawerStep}
        onStepClick={(idx) => setDrawerStep(idx === 1 ? 1 : 0)}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {drawerStep === 1 ? (
                <button
                  type="button"
                  disabled={savingEntry}
                  onClick={() => setDrawerStep(0)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#334155] hover:border-[#0F172A] hover:text-[#0F172A] disabled:opacity-40"
                >
                  <ArrowLeft size={13} /> Quay lại bước 1
                </button>
              ) : (
                <button
                  type="button"
                  disabled={savingEntry}
                  onClick={() => setEditingEntry(null)}
                  className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] disabled:opacity-40"
                >
                  Hủy
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {drawerStep === 0 ? (
                <>
                  {editingEntry?.entryId && (
                    <button
                      type="button"
                      disabled={savingEntry}
                      onClick={() => handleSaveEntryDrawer()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#334155] hover:border-[#2563EB] hover:text-[#1D4ED8] disabled:opacity-40"
                    >
                      {savingEntry && <Loader2 size={13} className="animate-spin" />}
                      Lưu nhanh
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDrawerStep(1)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    Tiếp tục <ArrowRight size={13} />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={savingEntry}
                  onClick={() => handleSaveEntryDrawer()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {savingEntry ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  <span>Lưu vào Hồ sơ gốc</span>
                </button>
              )}
            </div>
          </div>
        }
      >
        {editingEntry && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (drawerStep === 0) setDrawerStep(1);
              else handleSaveEntryDrawer(e);
            }}
          >
            <CollectionEntryForm
              source={editingEntry.source}
              fields={editingEntry.fields}
              showRepoUrl={editingEntry.source === 'projects'}
              industryId={industryId}
              step={drawerStep === 0 ? 1 : 2}
              achievementSuggestions={
                editingEntry.source === 'educations' ? [] : achievementChips
              }
              onChangeField={(field, val) =>
                setEditingEntry((prev) =>
                  prev ? { ...prev, fields: { ...prev.fields, [field]: val } } : null,
                )
              }
            />
          </form>
        )}
      </SlideDrawer>
    </div>
  );
};
