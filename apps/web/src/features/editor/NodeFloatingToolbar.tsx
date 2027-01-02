import React, { useEffect, useRef, useState } from 'react';
import { CanvasNode, CV_LANGUAGES, CvLanguageCode } from '@cv-cms/shared';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  GripVertical,
  Languages,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import { LanguageFlagIcon } from '../../components/LanguageFlagIcon';

export interface NodeFloatingToolbarProps {
  node: CanvasNode;
  breadcrumbParent?: CanvasNode | null;
  draggable: boolean;
  locked?: boolean;
  canMutate: boolean;
  translatable: boolean;
  translating: boolean;
  flipBelow?: boolean;
  topOffset?: string;
  onSelectParent?: (parentId: string) => void;
  onStartDrag?: (e: React.MouseEvent) => void;
  onAddChildBlock: (node: CanvasNode) => void;
  onTranslateNode: (nodeId: string, lang: CvLanguageCode) => void;
  onToggleCopilot: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
}

/**
 * Shared contextual floating toolbar used on BOTH root freeform containers (FreeformCanvas)
 * and nested flow blocks/sections (CvNodeRenderer).
 * Features: Parent breadcrumb, drag handle, Quick Add (+), AI Quick-Translate popover, AI chat, Duplicate, Delete.
 */
export const NodeFloatingToolbar: React.FC<NodeFloatingToolbarProps> = ({
  node,
  breadcrumbParent,
  draggable,
  locked = false,
  canMutate,
  translatable,
  translating,
  flipBelow = false,
  topOffset = '-26px',
  onSelectParent,
  onStartDrag,
  onAddChildBlock,
  onTranslateNode,
  onToggleCopilot,
  onDuplicateNode,
  onDeleteNode,
}) => {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [langMenuOpen]);

  const addTitle =
    node.type === 'Container'
      ? `Thêm khối con vào “${node.name}”`
      : `Thêm khối mới ngay bên dưới “${node.name}”`;

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        top: flipBelow ? '4px' : topOffset,
        left: '0px',
        zIndex: 600,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2.5px 6px',
        borderRadius: '5px',
        backgroundColor: '#131B36',
        color: '#FFFFFF',
        fontSize: '10px',
        fontWeight: 600,
        userSelect: 'none',
        boxShadow: '0 4px 14px rgba(15,23,42,0.28)',
        whiteSpace: 'nowrap',
        pointerEvents: 'auto',
      }}
    >
      {breadcrumbParent && onSelectParent && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectParent(breadcrumbParent.id);
            }}
            title={`Chọn nhóm cha “${breadcrumbParent.name}”`}
            style={{
              background: 'rgba(255,255,255,0.14)',
              border: 'none',
              borderRadius: '3px',
              color: '#93C5FD',
              padding: '1px 5px',
              fontSize: '9.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {breadcrumbParent.name}
          </button>
          <ChevronRight size={10} style={{ opacity: 0.6 }} />
        </>
      )}

      {draggable && onStartDrag ? (
        <span
          onMouseDown={onStartDrag}
          title={`Kéo để di chuyển “${node.name}”`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            cursor: 'grab',
            paddingRight: '2px',
          }}
        >
          <GripVertical size={10} color="#60A5FA" />
          <span>{node.name}</span>
        </span>
      ) : (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            paddingRight: '2px',
          }}
        >
          {locked && <Lock size={9} />}
          <span>{node.name}</span>
        </span>
      )}

      <span
        style={{
          width: 1,
          height: 12,
          background: 'rgba(255,255,255,0.18)',
          margin: '0 1px',
        }}
      />

      {/* Quick Add Child / Sibling Block (+) */}
      {canMutate && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAddChildBlock(node);
          }}
          title={addTitle}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(255,255,255,0.12)',
            border: 'none',
            color: '#FFFFFF',
            padding: '2px 4px',
            borderRadius: '3px',
            cursor: 'pointer',
          }}
        >
          <Plus size={11} strokeWidth={2.5} />
        </button>
      )}

      {/* Quick Block Language Translator Popover */}
      {translatable && (
        <div ref={menuRef} style={{ position: 'relative', display: 'inline-flex' }}>
          <button
            type="button"
            disabled={translating}
            onClick={(e) => {
              e.stopPropagation();
              setLangMenuOpen((v) => !v);
            }}
            title="Dịch nhanh nội dung khối này bằng AI"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              background: langMenuOpen ? '#FFFFFF' : 'rgba(255,255,255,0.92)',
              border: 'none',
              color: '#0F172A',
              padding: '1.5px 5px',
              borderRadius: '3px',
              fontSize: '9.5px',
              fontWeight: 600,
              cursor: translating ? 'wait' : 'pointer',
            }}
          >
            {translating ? (
              <Loader2 size={10} className="animate-spin text-[#2563EB]" />
            ) : (
              <Languages size={10} color="#2563EB" />
            )}
            <span>{translating ? 'Đang dịch' : 'Dịch'}</span>
            {!translating && <ChevronDown size={9} color="#475569" />}
          </button>

          {langMenuOpen && !translating && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                top: 'calc(100% + 4px)',
                left: 0,
                zIndex: 900,
                minWidth: '132px',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                padding: '4px',
                boxShadow: '0 10px 24px rgba(15,23,42,0.22)',
                color: '#0F172A',
              }}
            >
              <div
                style={{
                  padding: '2px 6px 4px',
                  fontSize: '9px',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: '#64748B',
                }}
              >
                Dịch khối sang
              </div>
              {CV_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLangMenuOpen(false);
                    onTranslateNode(node.id, lang.code);
                  }}
                  style={{
                    display: 'flex',
                    width: '100%',
                    alignItems: 'center',
                    gap: '6px',
                    border: 'none',
                    background: 'transparent',
                    borderRadius: '4px',
                    padding: '4px 6px',
                    fontSize: '10.5px',
                    fontWeight: 500,
                    color: '#0F172A',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#EFF6FF';
                    e.currentTarget.style.color = '#1D4ED8';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.color = '#0F172A';
                  }}
                >
                  <LanguageFlagIcon code={lang.code} size={14} />
                  <span>{lang.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AI Chat Toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleCopilot(node.id);
        }}
        title="Bật/tắt Trợ lý AI cho khối này"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          background: '#2563EB',
          border: 'none',
          color: '#FFFFFF',
          padding: '1.5px 5px',
          borderRadius: '3px',
          fontSize: '9.5px',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        <MessageSquare size={9} /> AI
      </button>

      {canMutate && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicateNode(node.id);
            }}
            title="Nhân bản"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: 'transparent',
              border: 'none',
              color: '#CBD5E1',
              padding: '2px 3px',
              borderRadius: '2px',
              cursor: 'pointer',
            }}
          >
            <Copy size={10} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteNode(node.id);
            }}
            title="Xóa khối"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: 'transparent',
              border: 'none',
              color: '#FDA4AF',
              padding: '2px 3px',
              borderRadius: '2px',
              cursor: 'pointer',
            }}
          >
            <Trash2 size={10} />
          </button>
        </>
      )}
    </div>
  );
};
