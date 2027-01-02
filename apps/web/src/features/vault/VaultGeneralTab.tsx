import React, { useRef, useState } from 'react';
import { CAREER_INDUSTRIES, CareerIndustryId, getCareerIndustry } from '@cv-cms/shared';
import {
  Briefcase,
  Check,
  Code2,
  Image as ImageIcon,
  Landmark,
  Layers,
  MapPin,
  Megaphone,
  Palette,
  Sparkles,
  TrendingUp,
  User,
  Users,
  X,
} from 'lucide-react';
import { AutoGrowTextarea } from '../../components/AutoGrowTextarea';
import { QuickPickChips } from '../../components/QuickPickChips';
import {
  INDUSTRY_HEADLINES,
  INDUSTRY_SUMMARY_STARTERS,
  LOCATION_QUICK_PICKS,
} from './vault-presets';

interface VaultGeneralTabProps {
  basics: Record<string, any>;
  industryId: CareerIndustryId;
  onUpdateBasics: (patch: Record<string, any>) => void;
}

const INDUSTRY_ICONS: Record<CareerIndustryId, React.ComponentType<{ size?: number; className?: string }>> = {
  it: Code2,
  business: TrendingUp,
  marketing: Megaphone,
  finance: Landmark,
  design: Palette,
  hr_admin: Users,
  general: Layers,
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const VaultGeneralTab: React.FC<VaultGeneralTabProps> = ({
  basics,
  industryId,
  onUpdateBasics,
}) => {
  const [avatarError, setAvatarError] = useState(false);
  const step1Ref = useRef<HTMLDivElement | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);

  const industry = getCareerIndustry(industryId);
  const headlineOptions = INDUSTRY_HEADLINES[industryId] || INDUSTRY_HEADLINES.general;
  const summaryStarters = INDUSTRY_SUMMARY_STARTERS[industryId] || INDUSTRY_SUMMARY_STARTERS.general;

  const fullName = String(basics?.fullName || '');
  const headline = String(basics?.headline || '');
  const location = String(basics?.location || '');
  const summary = String(basics?.summary || '');
  const avatarUrl = String(basics?.avatarUrl || '');

  const stepDone = [
    Boolean(industryId && headline.trim()),
    Boolean(fullName.trim() && location.trim()),
    Boolean(summary.trim().length >= 20),
  ];

  const jumpToStep = (ref: React.RefObject<HTMLDivElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="border-b border-[#E2E8F0] pb-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
          <User size={17} className="text-[#2563EB]" />
          <span>Thông tin chung</span>
        </h2>
        <p className="mt-1 text-xs text-[#64748B]">
          Chọn lĩnh vực nghề nghiệp để hệ thống tự điều chỉnh thẻ gợi ý, kỹ năng và mẫu CV phù hợp nhất với bạn.
        </p>
      </div>

      {/* Live Executive Profile Preview Banner */}
      <div className="overflow-hidden rounded-xl border border-[#1E294B] bg-gradient-to-r from-[#131B36] via-[#172347] to-[#1E2F5C] p-5 text-white shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-15 w-15 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/25 bg-white/10 text-base font-bold text-white shadow-inner">
            {avatarUrl.trim() && !avatarError ? (
              <img
                src={avatarUrl.trim()}
                alt={fullName || 'Avatar'}
                onError={() => setAvatarError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{getInitials(fullName)}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-base font-bold tracking-tight text-white">
                {fullName.trim() || 'Chưa nhập họ và tên'}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#60A5FA]/35 bg-[#2563EB]/25 px-2.5 py-0.5 text-[10.5px] font-medium text-[#BFDBFE]">
                <Briefcase size={10} />
                {industry.shortLabel}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs font-medium text-[#CBD5E1]">
              {headline.trim() || 'Chưa chọn chức danh hoặc vị trí mục tiêu'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1">
                <MapPin size={11} className="text-[#60A5FA]" />
                {location.trim() || 'Chưa cập nhật khu vực'}
              </span>
              <span className="text-white/20">•</span>
              <span>
                Hoàn thiện thông tin chung:{' '}
                <strong className="text-white">
                  {stepDone.filter(Boolean).length}/3 bước
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Step Jump Bar */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { idx: 0, title: 'Lĩnh vực & Chức danh', ref: step1Ref },
          { idx: 1, title: 'Định danh & Khu vực', ref: step2Ref },
          { idx: 2, title: 'Giới thiệu bản thân', ref: step3Ref },
        ].map((s) => (
          <button
            key={s.idx}
            type="button"
            onClick={() => jumpToStep(s.ref)}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${stepDone[s.idx]
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:border-[#86EFAC]'
                : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#2563EB]/60 hover:bg-[#F8FAFC]'
              }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold ${stepDone[s.idx]
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#EFF6FF] text-[#1D4ED8]'
                }`}
            >
              {stepDone[s.idx] ? <Check size={11} /> : s.idx + 1}
            </span>
            <span className="truncate text-[11.5px] font-semibold">{s.title}</span>
          </button>
        ))}
      </div>

      {/* STEP 1: LĨNH VỰC & CHỨC DANH */}
      <div
        ref={step1Ref}
        className="scroll-mt-6 space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-6 text-xs shadow-2xs"
      >
        <div className="flex items-start justify-between gap-2 border-b border-[#F1F5F9] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-bold text-[#1D4ED8]">
              1
            </span>
            <div>
              <h3 className="text-[13px] font-bold text-[#0F172A]">
                Lĩnh vực nghề nghiệp & Vị trí mục tiêu
              </h3>
              <p className="text-[11px] text-[#64748B]">
                Chọn lĩnh vực hoạt động chính — toàn bộ gợi ý chức danh, kỹ năng và mẫu thành tích sẽ tự động cập nhật theo ngành.
              </p>
            </div>
          </div>
        </div>

        {/* 7-Industry Adaptive Card Picker */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {CAREER_INDUSTRIES.map((item) => {
            const Icon = INDUSTRY_ICONS[item.id] || Layers;
            const active = industryId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onUpdateBasics({ industry: item.id })}
                className={`group relative flex items-start gap-2.5 rounded-lg border p-3 text-left transition ${active
                    ? 'border-[#2563EB] bg-[#EFF6FF]/80 ring-1 ring-[#2563EB]/25'
                    : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                  }`}
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${active
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#F1F5F9] text-[#475569] group-hover:bg-[#E2E8F0] group-hover:text-[#0F172A]'
                    }`}
                >
                  <Icon size={15} />
                </div>
                <div className="min-w-0 flex-1 pr-3">
                  <div
                    className={`truncate text-[12px] font-semibold ${active ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                      }`}
                  >
                    {item.label}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-[#64748B]">
                    {item.description}
                  </div>
                </div>
                {active && (
                  <span className="absolute top-2.5 right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#2563EB] text-white">
                    <Check size={10} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Adaptive Headline Input + Quick Picks */}
        <div className="border-t border-[#F1F5F9] pt-4">
          <label className="mb-1.5 block font-semibold text-[#334155]">
            Chức danh / Vị trí ứng tuyển mục tiêu
          </label>
          <input
            value={headline}
            onChange={(e) => onUpdateBasics({ headline: e.target.value })}
            placeholder={industry.expRolePlaceholder}
            className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none sm:max-w-lg"
          />
          <QuickPickChips
            label={`Vị trí phổ biến ngành ${industry.shortLabel}`}
            options={headlineOptions}
            value={headline}
            onSelect={(val) => onUpdateBasics({ headline: val })}
          />
        </div>
      </div>

      {/* STEP 2: ĐỊNH DANH, KHU VỰC & ẢNH ĐẠI DIỆN */}
      <div
        ref={step2Ref}
        className="scroll-mt-6 space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-6 text-xs shadow-2xs"
      >
        <div className="flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-bold text-[#1D4ED8]">
            2
          </span>
          <div>
            <h3 className="text-[13px] font-bold text-[#0F172A]">
              Thông tin định danh & Khu vực làm việc
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Xuất hiện trực tiếp ở phần đầu trang CV của bạn.
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-semibold text-[#334155]">Họ và tên</label>
            <input
              value={fullName}
              onChange={(e) => onUpdateBasics({ fullName: e.target.value })}
              placeholder="VD: Nguyễn Minh Anh"
              className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#334155]">
              <ImageIcon size={13} className="text-[#64748B]" /> Ảnh đại diện (Link URL, tùy chọn)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                value={avatarUrl}
                onChange={(e) => {
                  setAvatarError(false);
                  onUpdateBasics({ avatarUrl: e.target.value });
                }}
                placeholder="https://... (ảnh chân dung rõ nét)"
                className="h-9.5 min-w-0 flex-1 rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
              {avatarUrl && (
                <button
                  type="button"
                  title="Xóa ảnh đại diện"
                  onClick={() => {
                    setAvatarError(false);
                    onUpdateBasics({ avatarUrl: '' });
                  }}
                  className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-md border border-[#CBD5E1] text-[#64748B] hover:border-[#DC2626] hover:text-[#DC2626]"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-[#F1F5F9] pt-4">
          <label className="mb-1.5 block font-semibold text-[#334155]">Địa điểm / Khu vực</label>
          <input
            value={location}
            onChange={(e) => onUpdateBasics({ location: e.target.value })}
            placeholder="VD: TP. Hồ Chí Minh, Việt Nam"
            className="h-9.5 w-full rounded-md border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none sm:max-w-md"
          />
          <QuickPickChips
            label="Khu vực phổ biến"
            options={LOCATION_QUICK_PICKS}
            value={location}
            onSelect={(val) => onUpdateBasics({ location: val })}
          />
        </div>
      </div>

      {/* STEP 3: GIỚI THIỆU BẢN THÂN */}
      <div
        ref={step3Ref}
        className="scroll-mt-6 space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 text-xs shadow-2xs"
      >
        <div className="flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-bold text-[#1D4ED8]">
            3
          </span>
          <div>
            <h3 className="text-[13px] font-bold text-[#0F172A]">Giới thiệu bản thân</h3>
            <p className="text-[11px] text-[#64748B]">
              Đoạn tóm tắt ngắn 2–4 câu nêu bật kinh nghiệm, thế mạnh cốt lõi và mục tiêu nghề nghiệp.
            </p>
          </div>
        </div>

        <AutoGrowTextarea
          minHeight={108}
          value={summary}
          onChange={(val) => onUpdateBasics({ summary: val })}
          placeholder="Tóm tắt ngắn gọn thế mạnh, số năm kinh nghiệm và giá trị bạn mang lại cho doanh nghiệp..."
          className="p-3 text-sm"
        />

        {/* Industry-matched starter templates */}
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#334155]">
            <Sparkles size={12} className="text-[#2563EB]" />
            <span>Mẫu giới thiệu gợi ý cho ngành {industry.shortLabel} (bấm để điền nhanh)</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {summaryStarters.map((starter) => (
              <button
                key={starter.label}
                type="button"
                onClick={() => onUpdateBasics({ summary: starter.text })}
                className="rounded-lg border border-[#CBD5E1] bg-white p-3 text-left transition hover:border-[#2563EB] hover:bg-[#EFF6FF]/50"
              >
                <div className="text-[11px] font-semibold text-[#1D4ED8]">{starter.label}</div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#475569]">
                  {starter.text}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
