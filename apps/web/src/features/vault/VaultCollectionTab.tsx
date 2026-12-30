import React from 'react';
import { Briefcase, GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';

interface VaultCollectionTabProps {
  kind: 'experiences' | 'educations';
  entries: any[];
  onCreate: () => void;
  onEdit: (entry: any) => void;
  onDelete: (entryId: string, title?: string) => void;
}

/**
 * Shared GitHub-Settings-styled section view reused for both
 * Experiences and Educations tabs in the Master Profile Vault.
 */
export const VaultCollectionTab: React.FC<VaultCollectionTabProps> = ({
  kind,
  entries,
  onCreate,
  onEdit,
  onDelete,
}) => {
  const isExperience = kind === 'experiences';
  const title = isExperience ? 'Kinh nghiệm làm việc' : 'Học vấn';
  const subtitle = isExperience
    ? 'Lưu các vị trí công việc và thành tích nổi bật để AI chọn lọc phù hợp từng mô tả công việc.'
    : 'Lưu quá trình đào tạo, bằng cấp, GPA và thành tích học tập của bạn.';
  const emptyLabel = isExperience
    ? 'Chưa có kinh nghiệm làm việc nào trong Hồ sơ gốc.'
    : 'Chưa có thông tin học vấn nào trong Hồ sơ gốc.';
  const addLabel = isExperience ? 'Thêm kinh nghiệm' : 'Thêm học vấn';
  const Icon = isExperience ? Briefcase : GraduationCap;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
            <Icon size={17} className="text-[#2563EB]" />
            <span>{title}</span>
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
        >
          <Plus size={13} />
          <span>{addLabel}</span>
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center text-xs text-[#64748B]">
          <Icon size={24} className="mx-auto mb-2.5 text-[#CBD5E1]" />
          <p className="font-medium text-[#334155]">{emptyLabel}</p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            Nhấn <strong>{addLabel}</strong> để bổ sung dữ liệu thật cho CV của bạn.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => {
            const heading = isExperience
              ? entry.fields?.role || 'Chưa có chức vụ'
              : entry.fields?.degree || 'Chưa có bằng cấp';
            const meta = isExperience
              ? [entry.fields?.company, entry.fields?.period].filter(Boolean).join(' · ')
              : [entry.fields?.school, entry.fields?.period].filter(Boolean).join(' · ');

            return (
              <div
                key={entry.id}
                className="rounded-lg border border-[#E2E8F0] bg-white p-4 text-xs shadow-2xs transition hover:border-[#CBD5E1]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold text-[#0F172A]">{heading}</div>
                    {meta && <div className="mt-0.5 text-[11.5px] font-medium text-[#64748B]">{meta}</div>}

                    {isExperience && Array.isArray(entry.fields?.bullets) && entry.fields.bullets.length > 0 && (
                      <ul className="mt-2.5 space-y-1 text-[11.5px] leading-relaxed text-[#334155]">
                        {entry.fields.bullets.map((b: string, idx: number) => (
                          <li key={idx} className="flex gap-1.5">
                            <span className="text-[#2563EB]">•</span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {!isExperience && entry.fields?.details && (
                      <p className="mt-2 text-[11.5px] leading-relaxed text-[#334155]">
                        {entry.fields.details}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      title="Chỉnh sửa"
                      onClick={() => onEdit(entry)}
                      className="rounded-md p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      title="Xóa"
                      onClick={() => onDelete(entry.id, heading)}
                      className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
