import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CvDocumentState } from '@cv-cms/shared';
import { api } from '../../lib/api';
import { StaticCvPages } from './StaticCvPages';

/**
 * Dedicated pixel-perfect print render view consumed by Playwright PDF Exporter.
 * Sets data-cv-ready="true" once loaded so Chromium captures exact vector text & layout.
 */
export const PrintRenderPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const renderToken = searchParams.get('renderToken') || '';
  const maskSensitive = searchParams.get('maskSensitive') === '1';
  const inkSaver = searchParams.get('inkSaver') === '1';
  const pageSizeParam = searchParams.get('pageSize');
  const pageSizeOverride =
    pageSizeParam === 'LETTER' ? 'LETTER' : pageSizeParam === 'A4' ? 'A4' : undefined;

  const [doc, setDoc] = useState<CvDocumentState | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id || !renderToken) {
      setError('Thiếu CV ID hoặc renderToken');
      return;
    }
    api
      .get<CvDocumentState>(`/cvs/${id}/render-payload`, { params: { renderToken } })
      .then(({ data }) => setDoc(data))
      .catch((err) => setError(err?.response?.data?.message || 'Không thể tải dữ liệu render CV'));
  }, [id, renderToken]);

  if (error) {
    return <div className="p-8 text-rose-600">{error}</div>;
  }
  if (!doc) {
    return <div className="p-8 text-slate-500">Loading print document...</div>;
  }

  return (
    <div data-cv-ready="true" style={{ background: '#FFFFFF', margin: 0, padding: 0 }}>
      <StaticCvPages
        doc={doc}
        maskSensitive={maskSensitive}
        inkSaver={inkSaver}
        pageSizeOverride={pageSizeOverride}
      />
    </div>
  );
};
