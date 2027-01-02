import React, { useEffect, useState } from 'react';
import { CareerIndustryId, getCareerIndustry, RepeaterDataSource } from '@cv-cms/shared';
import { Plus, Sparkles } from 'lucide-react';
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
      minHeight={96}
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
  industryId?: CareerIndustryId;
  /** 'all' shows all fields (default for Editor); 1 or 2 renders focused guided step inside SlideDrawer */
  step?: 'all' | 1 | 2;
  achievementSuggestions?: string[];
}

/**
 * Reusable structured form for CV/Vault collection entries (`experiences` | `projects` | `educations`).
 * Shared between Editor's CollectionListEditor (step="all") and Master Profile's SlideDrawer (step 1 & 2).
 */
export const CollectionEntryForm: React.FC<CollectionEntryFormProps> = ({
  source,
  fields,
  onChangeField,
  showRepoUrl = false,
  industryId = 'general',
  step = 'all',
  achievementSuggestions = [],
}) => {
  const industry = getCareerIndustry(industryId);
  const showStep1 = step === 'all' || step === 1;
  const showStep2 = step === 'all' || step === 2;

  const appendBullet = (line: string) => {
    const current = Array.isArray(fields.bullets) ? fields.bullets : [];
    if (current.includes(line)) return;
    onChangeField('bullets', [...current, line]);
  };

  const renderAchievementChips = () => {
    if (step !== 2 || achievementSuggestions.length === 0) return null;
    return (
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#334155]">
          <Sparkles size={12} className="text-[#2563EB]" />
          <span>Gợi ý mẫu câu thành tích ngành {industry.shortLabel} (bấm để thêm nhanh)</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {achievementSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => appendBullet(s)}
              className="inline-flex items-start gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-left text-[11px] leading-snug text-[#334155] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
            >
              <Plus size={11} className="mt-0.5 shrink-0 text-[#2563EB]" />
              <span>{s}</span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderPreviewCard = () => {
    if (step !== 2) return null;
    const bullets = Array.isArray(fields.bullets) ? fields.bullets : [];

    return (
      <div className="rounded-lg border border-[#DBEAFE] bg-[#F8FAFC] p-4">
        <div className="mb-2 text-[10px] font-semibold tracking-wider text-[#2563EB] uppercase">
          Xem trước hiển thị trên CV
        </div>
        {source === 'experiences' && (
          <div>
            <div className="text-xs font-bold text-[#0F172A]">
              {fields.role || 'Chức vụ'}
              {fields.company ? ` — ${fields.company}` : ''}
            </div>
            {fields.period && (
              <div className="mt-0.5 text-[11px] text-[#64748B]">{fields.period}</div>
            )}
            {bullets.length > 0 ? (
              <ul className="mt-2 space-y-1 text-[11px] text-[#334155]">
                {bullets.map((b: string, i: number) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="text-[#2563EB]">•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-1.5 text-[11px] italic text-[#94A3B8]">
                Chưa có mô tả thành tích — nhập ở ô trên hoặc chọn mẫu gợi ý.
              </div>
            )}
          </div>
        )}

        {source === 'projects' && (
          <div>
            <div className="text-xs font-bold text-[#0F172A]">
              {fields.name || 'Tên dự án'}
              {fields.period ? ` (${fields.period})` : ''}
            </div>
            {fields.techStack && (
              <div className="mt-0.5 text-[11px] font-medium text-[#2563EB]">
                {fields.techStack}
              </div>
            )}
            {bullets.length > 0 ? (
              <ul className="mt-2 space-y-1 text-[11px] text-[#334155]">
                {bullets.map((b: string, i: number) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="text-[#2563EB]">•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-1.5 text-[11px] italic text-[#94A3B8]">
                Chưa có mô tả đóng góp — nhập ở ô trên hoặc chọn mẫu gợi ý.
              </div>
            )}
          </div>
        )}

        {source === 'educations' && (
          <div>
            <div className="text-xs font-bold text-[#0F172A]">
              {fields.degree || 'Bằng cấp / Chuyên ngành'}
              {fields.period ? ` · ${fields.period}` : ''}
            </div>
            {fields.school && (
              <div className="mt-0.5 text-[11px] text-[#64748B]">{fields.school}</div>
            )}
            {fields.details ? (
              <p className="mt-1.5 text-[11px] text-[#334155]">{fields.details}</p>
            ) : (
              <div className="mt-1.5 text-[11px] italic text-[#94A3B8]">
                Có thể thêm GPA, học bổng, đề tài hoặc thành tích nổi bật.
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  if (source === 'experiences') {
    return (
      <div className="space-y-4">
        {showStep1 && (
          <div className="space-y-3.5">
            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                Chức vụ / Vị trí đảm nhận
              </label>
              <input
                value={String(fields.role || '')}
                onChange={(e) => onChangeField('role', e.target.value)}
                placeholder={industry.expRolePlaceholder}
                className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                  Công ty / Tổ chức
                </label>
                <input
                  value={String(fields.company || '')}
                  onChange={(e) => onChangeField('company', e.target.value)}
                  placeholder={industry.expCompanyPlaceholder}
                  className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                  Thời gian
                </label>
                <input
                  value={String(fields.period || '')}
                  onChange={(e) => onChangeField('period', e.target.value)}
                  placeholder="03/2024 – Hiện tại"
                  className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {showStep2 && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                Thành tích & Trách nhiệm nổi bật (mỗi dòng là 1 gạch đầu dòng)
              </label>
              <BulletLinesTextarea
                bullets={Array.isArray(fields.bullets) ? fields.bullets : []}
                onChange={(nextB) => onChangeField('bullets', nextB)}
                placeholder="Nhập từng trách nhiệm hoặc kết quả định lượng, nhấn Enter để xuống gạch đầu dòng mới..."
              />
            </div>
            {renderAchievementChips()}
            {renderPreviewCard()}
          </div>
        )}
      </div>
    );
  }

  if (source === 'projects') {
    return (
      <div className="space-y-4">
        {showStep1 && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                  Tên dự án / Chiến dịch / Thành tựu
                </label>
                <input
                  value={String(fields.name || '')}
                  onChange={(e) => onChangeField('name', e.target.value)}
                  placeholder={industry.projectNamePlaceholder}
                  className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                  Thời gian / Năm
                </label>
                <input
                  value={String(fields.period || '')}
                  onChange={(e) => onChangeField('period', e.target.value)}
                  placeholder="2026"
                  className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                {industry.projectTechLabel}
              </label>
              <input
                value={String(fields.techStack || '')}
                onChange={(e) => onChangeField('techStack', e.target.value)}
                placeholder={industry.projectTechPlaceholder}
                className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            {showRepoUrl && (
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                  {industry.projectLinkLabel}
                </label>
                <input
                  value={String(fields.repoUrl || '')}
                  onChange={(e) => onChangeField('repoUrl', e.target.value)}
                  placeholder={industry.projectLinkPlaceholder}
                  className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 font-mono text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        {showStep2 && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                Mô tả vai trò & Kết quả đạt được (mỗi dòng là 1 gạch đầu dòng)
              </label>
              <BulletLinesTextarea
                bullets={Array.isArray(fields.bullets) ? fields.bullets : []}
                onChange={(nextB) => onChangeField('bullets', nextB)}
                placeholder="Mô tả quy mô, vai trò của bạn và kết quả nổi bật đạt được..."
              />
            </div>
            {renderAchievementChips()}
            {renderPreviewCard()}
          </div>
        )}
      </div>
    );
  }

  // Educations
  const eduDetailChips = [
    'GPA: .../4.0 · Xếp loại Giỏi / Khá',
    'Học bổng khuyến khích học tập',
    'Đề tài tốt nghiệp đạt loại Xuất sắc',
    'Thành viên tích cực CLB chuyên ngành / Hoạt động sinh viên',
  ];

  return (
    <div className="space-y-4">
      {showStep1 && (
        <div className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
              Bằng cấp / Chuyên ngành đào tạo
            </label>
            <input
              value={String(fields.degree || '')}
              onChange={(e) => onChangeField('degree', e.target.value)}
              placeholder={industry.eduDegreePlaceholder}
              className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                Trường học / Cơ sở đào tạo
              </label>
              <input
                value={String(fields.school || '')}
                onChange={(e) => onChangeField('school', e.target.value)}
                placeholder={industry.eduSchoolPlaceholder}
                className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
                Thời gian
              </label>
              <input
                value={String(fields.period || '')}
                onChange={(e) => onChangeField('period', e.target.value)}
                placeholder="2020 – 2024"
                className="h-9.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {showStep2 && (
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
              Chi tiết nổi bật (GPA, học bổng, luận văn, chứng chỉ...)
            </label>
            <AutoGrowTextarea
              value={String(fields.details || '')}
              minHeight={80}
              className="px-3"
              onChange={(val) => onChangeField('details', val)}
              placeholder="VD: GPA 3.6/4.0 · Học bổng khuyến khích học tập 3 học kỳ · Luận văn tốt nghiệp loại Xuất sắc"
            />
          </div>

          {step === 2 && (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#334155]">
                <Sparkles size={12} className="text-[#2563EB]" />
                <span>Chèn nhanh điểm nhấn học tập</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {eduDetailChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      const cur = String(fields.details || '').trim();
                      onChangeField('details', cur ? `${cur} · ${chip}` : chip);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] text-[#334155] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                  >
                    <Plus size={10} className="text-[#2563EB]" />
                    <span>{chip}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {renderPreviewCard()}
        </div>
      )}
    </div>
  );
};
