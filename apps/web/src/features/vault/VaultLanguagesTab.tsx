import React, { useState } from 'react';
import { Award, Check, Languages, Plus } from 'lucide-react';
import { QuickPickChips } from '../../components/QuickPickChips';
import { TagListInput } from '../../components/TagListInput';
import {
  COMMON_LANGUAGES,
  LANGUAGE_CERTIFICATES,
  LANGUAGE_PROFICIENCY_LEVELS,
} from './vault-presets';

interface VaultLanguagesTabProps {
  values: string[];
  onChange: (nextValues: string[]) => void;
}

/**
 * Flexible 2-step language composer + free-text TagListInput:
 * Step 1: Pick a language chip (or type custom language)
 * Step 2: Pick a general proficiency level OR pick a certificate + exact personal score
 * Output stays a clean string array ("Tiếng Anh (TOEIC 820)") 100% compatible with CV templates.
 */
export const VaultLanguagesTab: React.FC<VaultLanguagesTabProps> = ({ values, onChange }) => {
  const [languageName, setLanguageName] = useState('Tiếng Anh');
  const [mode, setMode] = useState<'level' | 'certificate'>('level');
  const [level, setLevel] = useState('Giao tiếp tốt');
  const [certId, setCertId] = useState('IELTS');
  const [certScore, setCertScore] = useState('');

  const selectedCert =
    LANGUAGE_CERTIFICATES.find((c) => c.id === certId) || LANGUAGE_CERTIFICATES[0];

  const buildFormattedLabel = (): string => {
    const cleanLang = languageName.trim();
    if (!cleanLang) return '';
    if (mode === 'level') {
      return level ? `${cleanLang} (${level})` : cleanLang;
    }
    const cleanScore = certScore.trim();
    if (certId === 'OTHER') {
      return cleanScore ? `${cleanLang} (${cleanScore})` : cleanLang;
    }
    return cleanScore
      ? `${cleanLang} (${selectedCert.label} ${cleanScore})`
      : `${cleanLang} (${selectedCert.label})`;
  };

  const previewLabel = buildFormattedLabel();
  const alreadyAdded = Boolean(
    previewLabel && values.some((v) => v.toLowerCase() === previewLabel.toLowerCase()),
  );

  const handleAddComposed = () => {
    if (!previewLabel || alreadyAdded) return;
    onChange([...values, previewLabel]);
    if (mode === 'certificate') {
      setCertScore('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-[#E2E8F0] pb-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
          <Languages size={17} className="text-[#2563EB]" />
          <span>Ngôn ngữ</span>
        </h2>
        <p className="mt-1 text-xs text-[#64748B]">
          Chọn nhanh ngôn ngữ kèm trình độ hoặc nhập điểm chứng chỉ thực tế của bạn (IELTS, TOEIC, JLPT, HSK…).
        </p>
      </div>

      {/* Flexible 2-Step Quick Builder */}
      <div className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-2xs">
        <div>
          <label className="mb-1 block text-[11.5px] font-semibold text-[#334155]">
            1. Chọn hoặc nhập ngôn ngữ
          </label>
          <input
            value={languageName}
            onChange={(e) => setLanguageName(e.target.value)}
            placeholder="VD: Tiếng Anh, Tiếng Nhật..."
            className="h-9 w-full rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none sm:max-w-xs"
          />
          <QuickPickChips
            label="Ngôn ngữ phổ biến"
            options={COMMON_LANGUAGES}
            value={languageName}
            onSelect={(val) => {
              setLanguageName(val);
              if (val === 'Tiếng Việt') {
                setMode('level');
                setLevel('Bản ngữ');
              } else if (val === 'Tiếng Nhật') {
                setCertId('JLPT');
              } else if (val === 'Tiếng Trung') {
                setCertId('HSK');
              } else if (val === 'Tiếng Hàn') {
                setCertId('TOPIK');
              } else if (val === 'Tiếng Anh') {
                setCertId('IELTS');
              }
            }}
          />
        </div>

        <div className="border-t border-[#F1F5F9] pt-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <label className="text-[11.5px] font-semibold text-[#334155]">
              2. Trình độ hoặc chứng chỉ
            </label>
            <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setMode('level')}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  mode === 'level'
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Mức trình độ
              </button>
              <button
                type="button"
                onClick={() => setMode('certificate')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition ${
                  mode === 'certificate'
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Award size={11} /> Chứng chỉ & điểm
              </button>
            </div>
          </div>

          {mode === 'level' ? (
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGE_PROFICIENCY_LEVELS.map((lv) => {
                const active = level === lv;
                return (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setLevel(lv)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition ${
                      active
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#2563EB]/60'
                    }`}
                  >
                    {active && <Check size={11} />}
                    <span>{lv}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {LANGUAGE_CERTIFICATES.map((cert) => {
                  const active = certId === cert.id;
                  return (
                    <button
                      key={cert.id}
                      type="button"
                      onClick={() => setCertId(cert.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#2563EB]/60'
                      }`}
                    >
                      {active && <Check size={10} />}
                      <span>{cert.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={certScore}
                  onChange={(e) => setCertScore(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddComposed();
                    }
                  }}
                  placeholder={`Nhập điểm/cấp độ (${selectedCert.placeholder})`}
                  className="h-9 w-full rounded-md border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none sm:max-w-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Live Preview & Add Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
          <div className="text-[11.5px] text-[#475569]">
            Hiển thị trên CV:{' '}
            <span className="font-semibold text-[#0F172A]">
              {previewLabel || '—'}
            </span>
          </div>
          <button
            type="button"
            disabled={!previewLabel || alreadyAdded}
            onClick={handleAddComposed}
            className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1]"
          >
            {alreadyAdded ? (
              <>
                <Check size={12} /> Đã có trong danh sách
              </>
            ) : (
              <>
                <Plus size={12} /> Thêm ngôn ngữ
              </>
            )}
          </button>
        </div>
      </div>

      {/* Saved List + Free-text Tag Editor */}
      <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 text-xs shadow-2xs">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[13px] font-bold text-[#0F172A]">
            Ngôn ngữ đã lưu ({values.length})
          </h3>
          <span className="text-[11px] text-[#64748B]">Hoặc gõ tự do trực tiếp bên dưới</span>
        </div>
        <TagListInput
          values={values}
          onChange={onChange}
          placeholder="Gõ thêm ngôn ngữ tự do rồi nhấn Enter..."
        />
      </div>
    </div>
  );
};
