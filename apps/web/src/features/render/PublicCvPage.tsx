import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CvDocumentState } from '@cv-cms/shared';
import { Printer } from 'lucide-react';
import { BrandLogo } from '../../components/AppNavbar';
import { api } from '../../lib/api';
import { StaticCvPages } from './StaticCvPages';

export const PublicCvPage: React.FC = () => {
  const { slugOrToken } = useParams<{ slugOrToken: string }>();
  const [doc, setDoc] = useState<CvDocumentState | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slugOrToken) return;
    api
      .get<CvDocumentState>(`/public/cvs/${slugOrToken}`)
      .then(({ data }) => setDoc(data))
      .catch((err) =>
        setError(err?.response?.data?.message || 'CV không tồn tại hoặc đang ở chế độ riêng tư.'),
      );
  }, [slugOrToken]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] p-6 text-xs text-[#475569]">
        <div className="max-w-sm rounded-lg border border-[#E2E8F0] bg-white p-6 text-center shadow-xs">
          <div className="font-semibold text-[#0F172A]">Không thể truy cập</div>
          <p className="mt-1.5 text-[#64748B]">{error}</p>
        </div>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] text-xs text-[#64748B]">
        Đang tải...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EDF1F7] py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-6 flex max-w-[794px] items-center justify-between rounded-lg bg-[#131B36] px-4 py-2.5 text-xs text-white shadow">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" />
          <span className="text-white/30">/</span>
          <span className="text-[#CBD5E1]">{doc.title}</span>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3 py-1.5 font-semibold text-white hover:bg-[#1D4ED8]"
        >
          <Printer size={13} /> In PDF A4
        </button>
      </div>

      <div className="flex flex-col items-center gap-6 print:gap-0">
        <StaticCvPages
          doc={doc}
          maskSensitive={doc.hideSensitiveOnPublic}
          pageClassName="shadow-[0_4px_20px_rgba(15,23,42,0.12)]"
        />
      </div>
    </div>
  );
};
