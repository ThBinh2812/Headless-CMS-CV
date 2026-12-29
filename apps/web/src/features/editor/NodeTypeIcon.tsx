import React from 'react';
import { NodeType } from '@cv-cms/shared';
import {
  FileText,
  Heading as HeadingIcon,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Minus,
  Repeat,
  Square,
  Tag,
  Type,
} from 'lucide-react';

export const SHORT_TYPE_LABELS: Record<NodeType, string> = {
  Container: 'Khung',
  Group: 'Nhóm',
  Repeater: 'Danh sách',
  Heading: 'Tiêu đề',
  Text: 'Văn bản',
  RichText: 'Gạch dòng',
  ContactItem: 'Liên hệ',
  BadgeList: 'Thẻ',
  Divider: 'Đường kẻ',
  Image: 'Ảnh',
  Shape: 'Nền',
};

export const NodeTypeIcon: React.FC<{ type: NodeType; className?: string }> = ({
  type,
  className = '',
}) => {
  const props = { size: 12, className: `shrink-0 ${className}` };
  switch (type) {
    case 'Container':
    case 'Group':
      return <LayoutGrid {...props} />;
    case 'Repeater':
      return <Repeat {...props} />;
    case 'Heading':
      return <HeadingIcon {...props} />;
    case 'Text':
      return <Type {...props} />;
    case 'RichText':
      return <List {...props} />;
    case 'BadgeList':
      return <Tag {...props} />;
    case 'Divider':
      return <Minus {...props} />;
    case 'Image':
      return <ImageIcon {...props} />;
    case 'Shape':
      return <Square {...props} />;
    default:
      return <FileText {...props} />;
  }
};
