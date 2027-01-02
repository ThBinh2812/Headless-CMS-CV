import React, { useState } from 'react';
import { CareerIndustryId, getCareerIndustry } from '@cv-cms/shared';
import {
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
import { SlideDrawer } from '../../components/SlideDrawer';

interface SyncReport {
  repo: string;
  steps: string[];
  contributorCommits: number;
  totalCommits: number;
}

interface VaultProjectsTabProps {
  industryId: CareerIndustryId;
  projects: any[];
  ghUsername: string;
  onChangeGhUsername: (val: string) => void;
  repoInput: string;
  onChangeRepoInput: (val: string) => void;
  loadingRepos: boolean;
  syncingRepo: boolean;
  reposList: any[];
  lastSyncReport: SyncReport | null;
  onFetchRepos: () => void;
  onSyncRepo: (repoUrlOrSlug: string) => void;
  onCreateManual: () => void;
  onEditProject: (entry: any) => void;
  onDeleteProject: (entryId: string, name?: string) => void;
}

export const VaultProjectsTab: React.FC<VaultProjectsTabProps> = ({
  industryId,
  projects,
  ghUsername,
  onChangeGhUsername,
  repoInput,
  onChangeRepoInput,
  loadingRepos,
  syncingRepo,
  reposList,
  lastSyncReport,
  onFetchRepos,
  onSyncRepo,
  onCreateManual,
  onEditProject,
  onDeleteProject,
}) => {
  const industry = getCareerIndustry(industryId);
  const [githubDrawerOpen, setGithubDrawerOpen] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
            <FolderGit2 size={17} className="text-[#2563EB]" />
            <span>{industry.projectHeading}</span>
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">{industry.projectSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {industry.supportsGithub && (
            <button
              type="button"
              onClick={() => setGithubDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
            >
              <GitBranch size={13} className="text-[#2563EB]" />
              <span>Nhập từ GitHub</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCreateManual}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            <Plus size={13} />
            <span>{industry.supportsGithub ? 'Thêm dự án' : 'Thêm mục mới'}</span>
          </button>
        </div>
      </div>

      {/* Saved Projects / Portfolio Grid */}
      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center text-xs text-[#64748B]">
          <FolderGit2 size={26} className="mx-auto mb-2.5 text-[#CBD5E1]" />
          <p className="font-semibold text-[#334155]">
            Chưa có mục nào trong {industry.projectTabLabel.toLowerCase()}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[11.5px] text-[#94A3B8]">
            {industry.supportsGithub
              ? 'Bấm "Nhập từ GitHub" để AI tự đọc kho mã nguồn hoặc bấm "Thêm dự án" để tự nhập theo từng bước.'
              : 'Bấm "Thêm mục mới" để ghi lại các dự án, chiến dịch hoặc thành tựu ấn tượng theo từng bước gọn gàng.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {industry.supportsGithub && (
              <button
                type="button"
                onClick={() => setGithubDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
              >
                <GitBranch size={13} className="text-[#2563EB]" /> Nhập từ GitHub
              </button>
            )}
            <button
              type="button"
              onClick={onCreateManual}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Plus size={13} /> Thêm ngay
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {projects.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4.5 text-xs shadow-2xs transition hover:border-[#CBD5E1]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-bold text-[#0F172A]">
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
                      title="Chỉnh sửa"
                      onClick={() => onEditProject(entry)}
                      className="rounded-md p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      title="Xóa"
                      onClick={() => onDeleteProject(entry.id, entry.fields?.name)}
                      className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {Array.isArray(entry.fields?.bullets) && entry.fields.bullets.length > 0 && (
                  <ul className="mt-2.5 space-y-1 text-[11.5px] leading-relaxed text-[#334155]">
                    {entry.fields.bullets.slice(0, 3).map((b: string, i: number) => (
                      <li key={i} className="flex gap-1.5">
                        <span className="text-[#2563EB]">•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-3.5 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5 text-[10.5px]">
                {entry.source === 'github' ? (
                  <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[#1D4ED8]">
                    <GitBranch size={10} /> GitHub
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
                    Xem liên kết <ExternalLink size={10} />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slide-over Right Drawer for GitHub Quick Analyzer (IT Industry) */}
      <SlideDrawer
        open={githubDrawerOpen}
        onClose={() => !syncingRepo && setGithubDrawerOpen(false)}
        closeDisabled={syncingRepo}
        title="Phân tích nhanh dự án từ GitHub"
        subtitle="Dán link repo công khai hoặc tải danh sách repo của bạn — hệ thống tự đọc README, công nghệ và đóng góp."
        icon={<GitBranch size={16} />}
        size="lg"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              disabled={syncingRepo}
              onClick={() => setGithubDrawerOpen(false)}
              className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] disabled:opacity-40"
            >
              Đóng
            </button>
          </div>
        }
      >
        <div className="space-y-5 text-xs">
          {/* Step A: Find by GitHub Username */}
          <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <label className="block text-[11.5px] font-semibold text-[#334155]">
              1. GitHub Username của bạn (để lọc đúng commit đóng góp)
            </label>
            <div className="flex gap-2">
              <input
                value={ghUsername}
                onChange={(e) => onChangeGhUsername(e.target.value)}
                placeholder="vd: ThBinh2812"
                className="h-9 min-w-0 flex-1 rounded-md border border-[#CBD5E1] bg-white px-3 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                disabled={loadingRepos || !ghUsername.trim()}
                onClick={onFetchRepos}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 font-medium text-[#334155] hover:border-[#2563EB] hover:text-[#1D4ED8] disabled:opacity-40"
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

          {/* Step B: Direct Repo URL */}
          <div className="space-y-2">
            <label className="block text-[11.5px] font-semibold text-[#334155]">
              2. Dán trực tiếp link Repository công khai (hoặc owner/repo)
            </label>
            <div className="flex gap-2">
              <input
                value={repoInput}
                onChange={(e) => onChangeRepoInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && repoInput.trim() && !syncingRepo) {
                    e.preventDefault();
                    onSyncRepo(repoInput);
                  }
                }}
                placeholder="https://github.com/username/ten-du-an"
                className="h-9.5 min-w-0 flex-1 rounded-md border border-[#CBD5E1] px-3 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                disabled={syncingRepo || !repoInput.trim()}
                onClick={() => onSyncRepo(repoInput)}
                className="inline-flex h-9.5 shrink-0 items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-40"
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

          <AgentProgressCard
            active={syncingRepo}
            label="Đang đọc mã nguồn & tổng hợp dự án từ GitHub..."
          />

          {lastSyncReport && !syncingRepo && (
            <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-[11.5px] text-[#1E3A8A]">
              <div className="font-semibold">
                Đã phân tích xong <span className="font-mono">{lastSyncReport.repo}</span>
                {lastSyncReport.contributorCommits > 0
                  ? ` · Đã lọc ${lastSyncReport.contributorCommits} commit đóng góp của bạn`
                  : lastSyncReport.totalCommits > 0
                    ? ` · Đã đọc ${lastSyncReport.totalCommits} commit gần nhất`
                    : ''}
              </div>
              {lastSyncReport.steps.length > 0 && (
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-[10.5px] font-medium text-[#1D4ED8] hover:underline">
                    Xem chi tiết {lastSyncReport.steps.length} bước đọc mã nguồn
                  </summary>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {lastSyncReport.steps.map((t, i) => (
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
            <div className="space-y-2">
              <div className="text-[10.5px] font-semibold tracking-wider text-[#64748B] uppercase">
                Kho mã nguồn công khai ({reposList.length})
              </div>
              <div className="divide-y divide-[#F1F5F9] overflow-hidden rounded-lg border border-[#E2E8F0]">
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
                      onClick={() => onSyncRepo(r.fullName)}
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
      </SlideDrawer>
    </div>
  );
};
