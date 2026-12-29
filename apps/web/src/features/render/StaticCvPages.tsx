import React, { useMemo } from 'react';
import { CanvasNode, CvDocumentState, PAGE_DIMENSIONS } from '@cv-cms/shared';
import { CvNodeRenderer } from './CvNodeRenderer';

interface StaticCvPagesProps {
  doc: CvDocumentState;
  maskSensitive?: boolean;
  inkSaver?: boolean;
  pageSizeOverride?: 'A4' | 'LETTER';
  contentScale?: number;
  pageClassName?: string;
}

/**
 * Produces an ink-friendly monochrome-background clone of the document when user
 * turns off "Giữ màu nền", ensuring light text on formerly dark sidebars remains 100% readable.
 */
function buildInkSaverDoc(doc: CvDocumentState): CvDocumentState {
  const next: CvDocumentState = JSON.parse(JSON.stringify(doc));
  next.theme.tokens.colors = {
    ...next.theme.tokens.colors,
    surface: '#FFFFFF',
    mutedSurface: '#FFFFFF',
    onPrimary: '#0F172A',
    border: '#CBD5E1',
  };
  for (const page of next.pages) {
    page.background = '#FFFFFF';
  }
  for (const node of Object.values(next.nodes)) {
    if (!node.props) continue;
    if (node.type === 'Container' || node.type === 'Shape') {
      if (node.props.background && node.props.background !== 'transparent') {
        node.props.background = 'transparent';
        if (node.parentId === null) {
          node.props.borderColor = 'border';
          node.props.borderWidth = 1;
        }
      }
    }
    if (node.type === 'BadgeList') {
      node.props.background = 'transparent';
      node.props.color = 'text';
      node.props.borderColor = 'border';
    }
    if (node.props.color === 'onPrimary' || node.props.color === '#93C5FD') {
      node.props.color = 'primary';
    }
  }
  return next;
}

/**
 * Single Source of Truth static page renderer shared by PublicCvPage, PrintRenderPage (Playwright PDF),
 * and PdfExportModal (live print preview before exporting).
 */
export const StaticCvPages: React.FC<StaticCvPagesProps> = ({
  doc,
  maskSensitive = false,
  inkSaver = false,
  pageSizeOverride,
  contentScale = 1,
  pageClassName = '',
}) => {
  const effectiveDoc = useMemo(() => (inkSaver ? buildInkSaverDoc(doc) : doc), [doc, inkSaver]);
  const pageSize = pageSizeOverride || effectiveDoc.theme.pageSize || 'A4';
  const dims = PAGE_DIMENSIONS[pageSize];

  return (
    <>
      {effectiveDoc.pages.map((page) => {
        const sortedNodes = page.rootNodeIds
          .map((nid) => effectiveDoc.nodes[nid])
          .filter((n): n is CanvasNode => Boolean(n && n.frame?.visible !== false))
          .sort((a, b) => (a.frame.zIndex ?? 1) - (b.frame.zIndex ?? 1));

        return (
          <div
            key={page.id}
            className={`cv-print-page ${pageClassName}`.trim()}
            style={{
              width: `${dims.width}px`,
              height: `${dims.height}px`,
              backgroundColor: page.background || '#FFFFFF',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${dims.width}px`,
                height: `${dims.height}px`,
                position: 'relative',
                transform: contentScale !== 1 ? `scale(${contentScale})` : undefined,
                transformOrigin: 'top left',
              }}
            >
              {sortedNodes.map((node) => (
                <div
                  key={node.id}
                  style={{
                    position: 'absolute',
                    left: `${node.frame.x}px`,
                    top: `${node.frame.y}px`,
                    width: `${node.frame.width}px`,
                    height: node.frame.height === 'auto' ? 'auto' : `${node.frame.height}px`,
                    transform: node.frame.rotation ? `rotate(${node.frame.rotation}deg)` : undefined,
                    zIndex: node.frame.zIndex ?? 1,
                  }}
                >
                  <CvNodeRenderer
                    nodeId={node.id}
                    doc={effectiveDoc}
                    maskSensitive={maskSensitive}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
};
