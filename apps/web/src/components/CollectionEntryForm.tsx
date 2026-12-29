import React, { useEffect, useState } from 'react';
import { RepeaterDataSource } from '@cv-cms/shared';
import { AutoGrowTextarea } from './AutoGrowTextarea';

/** Multi-line bullet textarea that preserves Enter / empty lines while typing and auto-grows to show 100% of text */
export const BulletLinesTextarea: React.FC<{
  bullets: string[];
  onChange: (nextBullets: string[]) => void;
  placeholder: string;
}> = ({ bullets, onChange, placeholder }) => {
  const [rawText, setRawText] = useState((bullets || []).join('\n'));

  useEffect(() => {
    const incoming = (bullets || []).join('\n');
    const normalizedCurrent = rawText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .join('\n');
    if (incoming !== normalizedCurrent) {
      setRawText(incoming);
    }
  }, [bullets]);

  return (
    <AutoGrowTextarea
      value={rawText}
      placeholder={placeholder}
      minHeight={88}
      className="px-3"
      onChange={(val) => {
        setRawText(val);
        const parsed = val
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);
        onChange(parsed);
      }}
    />
  );
};

export function createBlankCollectionFields(source: RepeaterDataSource): Record<string, any> {
  if (source === 'experiences') {
    return {
      role: '',
      company: '',
      period: '',
      bullets: [],
    };
  }
  if (source === 'projects') {
    return {
      name: '',
      techStack: '',
      period: String(new Date().getFullYear()),
      repoUrl: '',
      bullets: [],
    };
  }
  return {
    degree: '',
    school: '',
    period: '',
    details: '',
  };
}

interface CollectionEntryFormProps {
  source: RepeaterDataSource;
  fields: Record<string, any>;
  onChangeField: (field: string, value: any) => void;
  showRepoUrl?: boolean;
}

/**
 * Reusable structured form for CV/Vault collection entries (`experiences` | `projects` | `educations`).
 * Shared between Editor's CollectionListEditor and Master Profile's VaultPage.
 */
export const CollectionEntryForm: React.FC<CollectionEntryFormProps> = ({
  source,
  fields,
  onChangeField,
  showRepoUrl = false,
}) => {
  if (source === 'experiences') {
    return (
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#475569]">Chức vụ</label>
          <input
            value={String(fields.role || '')}
            onChange={(e) => onChangeField('role', e.target.value)}
            placeholder="VD: Senior Full-Stack Developer"
            className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-[#475569]">Công ty</label>
            <input
              value={String(fields.company || '')}
              onChange={(e) => onChangeField('company', e.target.value)}
              placeholder="VD: NovaTech Cloud"
              className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#475569]">Thời gian</label>
            <input
              value={String(fields.period || '')}
              onChange={(e) => onChangeField('period', e.target.value)}
              placeholder="03/2024 – Hiện tại"
              className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#475569]">
            Thành tích & Trách nhiệm (mỗi dòng là một gạch đầu dòng)
          </label>
          <BulletLinesTextarea
            bullets={Array.isArray(fields.bullets) ? fields.bullets : []}
            onChange={(nextB) => onChangeField('bullets', nextB)}
            placeholder="Nhập từng thành tích nổi bật, nhấn Enter để xuống gạch đầu dòng mới..."
          />
        </div>
      </div>
    );
  }

  if (source === 'projects') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-[#475569]">Tên dự án</label>
            <input
              value={String(fields.name || '')}
              onChange={(e) => onChangeField('name', e.target.value)}
              placeholder="VD: ModuCV — Agentic CV Studio"
              className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#475569]">
              Thời gian / Năm
            </label>
            <input
              value={String(fields.period || '')}
              onChange={(e) => onChangeField('period', e.target.value)}
              placeholder="2026"
              className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#475569]">
            Công nghệ sử dụng
          </label>
          <input
            value={String(fields.techStack || '')}
            onChange={(e) => onChangeField('techStack', e.target.value)}
            placeholder="VD: TypeScript · React · NestJS · MongoDB"
            className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        {showRepoUrl && (
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#475569]">
              Link GitHub / Demo (tùy chọn)
            </label>
            <input
              value={String(fields.repoUrl || '')}
              onChange={(e) => onChangeField('repoUrl', e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 font-mono text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        )}
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#475569]">
            Mô tả & Đóng góp của bạn (mỗi dòng là một gạch đầu dòng)
          </label>
          <BulletLinesTextarea
            bullets={Array.isArray(fields.bullets) ? fields.bullets : []}
            onChange={(nextB) => onChangeField('bullets', nextB)}
            placeholder="Mô tả kiến trúc, vai trò và kết quả nổi bật của bạn trong dự án..."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-[11px] font-medium text-[#475569]">
          Bằng cấp / Ngành học
        </label>
        <input
          value={String(fields.degree || '')}
          onChange={(e) => onChangeField('degree', e.target.value)}
          placeholder="VD: Kỹ sư Kỹ thuật Phần mềm"
          className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-medium text-[#475569]">Trường học</label>
          <input
            value={String(fields.school || '')}
            onChange={(e) => onChangeField('school', e.target.value)}
            placeholder="VD: Đại học Bách Khoa TP.HCM"
            className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#475569]">Thời gian</label>
          <input
            value={String(fields.period || '')}
            onChange={(e) => onChangeField('period', e.target.value)}
            placeholder="2020 – 2024"
            className="h-8.5 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-[11px] font-medium text-[#475569]">
          Chi tiết (GPA, học bổng, luận văn...)
        </label>
        <AutoGrowTextarea
          value={String(fields.details || '')}
          minHeight={64}
          className="px-3"
          onChange={(val) => onChangeField('details', val)}
          placeholder="GPA, giải thưởng, luận văn tốt nghiệp..."
        />
      </div>
    </div>
  );
};
