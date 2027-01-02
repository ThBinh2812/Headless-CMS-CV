import React, { useState } from 'react';
import { CareerIndustryId, getCareerIndustry } from '@cv-cms/shared';
import {
  ChevronDown,
  ChevronRight,
  GitBranch,
  Globe,
  Link2,
  Mail,
  Phone,
  ShieldCheck,
} from 'lucide-react';

interface VaultContactTabProps {
  basics: Record<string, any>;
  industryId: CareerIndustryId;
  ghUsername: string;
  onChangeGhUsername: (val: string) => void;
  onUpdateBasics: (patch: Record<string, any>) => void;
}

export const VaultContactTab: React.FC<VaultContactTabProps> = ({
  basics,
  industryId,
  ghUsername,
  onChangeGhUsername,
  onUpdateBasics,
}) => {
  const industry = getCareerIndustry(industryId);
  const [showOptionalGithub, setShowOptionalGithub] = useState(Boolean(ghUsername.trim()));

  return (
    <div className="space-y-5">
      <div className="border-b border-[#E2E8F0] pb-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
          <Link2 size={17} className="text-[#2563EB]" />
          <span>Liên hệ & Mạng xã hội</span>
        </h2>
        <p className="mt-1 text-xs text-[#64748B]">
          Quản lý thông tin liên lạc, quyền riêng tư khi chia sẻ CV công khai và các liên kết hồ sơ trực tuyến.
        </p>
      </div>

      {/* Card 1: Direct Contact & Privacy */}
      <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 text-xs shadow-2xs">
        <div className="border-b border-[#F1F5F9] pb-3">
          <h3 className="text-[13px] font-bold text-[#0F172A]">Thông tin liên lạc trực tiếp</h3>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Bạn có thể bật chế độ bảo vệ để tự động che Email / SĐT khi gửi link xem CV công khai.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#334155]">
              <Mail size={13} className="text-[#64748B]" /> Email liên hệ
            </label>
            <input
              type="email"
              value={basics?.email?.value ?? ''}
              onChange={(e) =>
                onUpdateBasics({
                  email: {
                    ...(basics?.email || { sensitive: true, maskMode: 'partial' }),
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
                checked={Boolean(basics?.email?.sensitive)}
                onChange={(e) =>
                  onUpdateBasics({
                    email: {
                      ...(basics?.email || { value: '', maskMode: 'partial' }),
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
              value={basics?.phone?.value ?? ''}
              onChange={(e) =>
                onUpdateBasics({
                  phone: {
                    ...(basics?.phone || { sensitive: true, maskMode: 'hide' }),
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
                checked={Boolean(basics?.phone?.sensitive)}
                onChange={(e) =>
                  onUpdateBasics({
                    phone: {
                      ...(basics?.phone || { value: '', maskMode: 'hide' }),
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
      </div>

      {/* Card 2: Online Links (Industry-Adaptive) */}
      <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 text-xs shadow-2xs">
        <div className="border-b border-[#F1F5F9] pb-3">
          <h3 className="text-[13px] font-bold text-[#0F172A]">Liên kết hồ sơ & Portfolio</h3>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Hiển thị gọn gàng trên phần liên hệ của CV để nhà tuyển dụng xem nhanh năng lực của bạn.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-semibold text-[#334155]">LinkedIn</label>
            <input
              value={basics?.linkedin || ''}
              onChange={(e) => onUpdateBasics({ linkedin: e.target.value })}
              placeholder="linkedin.com/in/ten-cua-ban"
              className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#334155]">
              <Globe size={13} className="text-[#64748B]" /> {industry.websiteLabel}
            </label>
            <input
              value={basics?.website || ''}
              onChange={(e) => onUpdateBasics({ website: e.target.value })}
              placeholder={industry.websitePlaceholder}
              className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {/* GitHub prominent for IT, collapsible optional for other industries */}
        {industry.supportsGithub ? (
          <div className="border-t border-[#F1F5F9] pt-4">
            <label className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#334155]">
              <GitBranch size={13} className="text-[#2563EB]" /> GitHub Username
            </label>
            <div className="flex h-9.5 overflow-hidden rounded-md border border-[#CBD5E1] focus-within:border-[#2563EB] sm:max-w-md">
              <span className="flex items-center border-r border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-xs text-[#64748B]">
                github.com/
              </span>
              <input
                value={ghUsername}
                onChange={(e) => onChangeGhUsername(e.target.value)}
                placeholder="username"
                className="min-w-0 flex-1 px-3 font-mono text-xs text-[#0F172A] focus:outline-none"
              />
            </div>
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              Dùng để lọc chính xác commit đóng góp của bạn khi nhập dự án từ GitHub.
            </p>
          </div>
        ) : (
          <div className="border-t border-[#F1F5F9] pt-3">
            <button
              type="button"
              onClick={() => setShowOptionalGithub((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748B] hover:text-[#0F172A]"
            >
              {showOptionalGithub ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <GitBranch size={12} />
              <span>Thêm liên kết GitHub (tùy chọn cho hồ sơ kỹ thuật)</span>
            </button>
            {showOptionalGithub && (
              <div className="mt-2.5 flex h-9.5 overflow-hidden rounded-md border border-[#CBD5E1] focus-within:border-[#2563EB] sm:max-w-md">
                <span className="flex items-center border-r border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-xs text-[#64748B]">
                  github.com/
                </span>
                <input
                  value={ghUsername}
                  onChange={(e) => onChangeGhUsername(e.target.value)}
                  placeholder="username"
                  className="min-w-0 flex-1 px-3 font-mono text-xs text-[#0F172A] focus:outline-none"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
