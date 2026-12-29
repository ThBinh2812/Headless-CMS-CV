import { NodeFrame, NodeType } from '../schemas/canvas.schema';

export type PropFieldKind =
  | 'text'
  | 'textarea'
  | 'number'
  | 'colorToken'
  | 'select'
  | 'boolean'
  | 'spacingToken'
  | 'binding';

export interface PropDefinition {
  key: string;
  label: string;
  kind: PropFieldKind;
  options?: Array<{ label: string; value: string }>;
  min?: number;
  max?: number;
  step?: number;
}

export interface ComponentDefinition {
  type: NodeType;
  label: string;
  category: 'content' | 'layout' | 'data' | 'visual';
  description: string;
  defaultFrame: Partial<NodeFrame>;
  defaultProps: Record<string, unknown>;
  defaultContent?: string;
  propDefinitions: PropDefinition[];
}

export const COMPONENT_REGISTRY: Record<NodeType, ComponentDefinition> = {
  Heading: {
    type: 'Heading',
    label: 'Tiêu đề',
    category: 'content',
    description: 'Tiêu đề chính hoặc tiêu đề mục trong CV',
    defaultFrame: { width: 320, height: 'auto', zIndex: 10 },
    defaultContent: 'Tiêu đề mục',
    defaultProps: {
      fontSize: 20,
      fontWeight: 700,
      color: 'primary',
      align: 'left',
      letterSpacing: 0,
      uppercase: false,
      lineHeight: 1.25,
    },
    propDefinitions: [
      { key: 'fontSize', label: 'Cỡ chữ (px)', kind: 'number', min: 10, max: 64, step: 1 },
      {
        key: 'fontWeight',
        label: 'Độ đậm chữ',
        kind: 'select',
        options: [
          { label: 'Vừa (500)', value: '500' },
          { label: 'Hơi đậm (600)', value: '600' },
          { label: 'Đậm (700)', value: '700' },
          { label: 'Rất đậm (800)', value: '800' },
        ],
      },
      { key: 'color', label: 'Màu chữ', kind: 'colorToken' },
      {
        key: 'align',
        label: 'Căn lề',
        kind: 'select',
        options: [
          { label: 'Căn trái', value: 'left' },
          { label: 'Căn giữa', value: 'center' },
          { label: 'Căn phải', value: 'right' },
        ],
      },
      { key: 'letterSpacing', label: 'Giãn khoảng cách chữ', kind: 'number', min: -2, max: 8, step: 0.5 },
      { key: 'uppercase', label: 'Viết in hoa toàn bộ', kind: 'boolean' },
      { key: 'lineHeight', label: 'Giãn dòng', kind: 'number', min: 1, max: 2.2, step: 0.05 },
    ],
  },
  Text: {
    type: 'Text',
    label: 'Đoạn văn bản',
    category: 'content',
    description: 'Đoạn văn bản tự do hoặc liên kết thông tin hồ sơ',
    defaultFrame: { width: 340, height: 'auto', zIndex: 10 },
    defaultContent: 'Nhập nội dung văn bản tại đây',
    defaultProps: {
      fontSize: 12,
      fontWeight: 400,
      color: 'text',
      align: 'left',
      lineHeight: 1.5,
      italic: false,
    },
    propDefinitions: [
      { key: 'fontSize', label: 'Cỡ chữ (px)', kind: 'number', min: 8, max: 32, step: 0.5 },
      {
        key: 'fontWeight',
        label: 'Độ đậm chữ',
        kind: 'select',
        options: [
          { label: 'Thường (400)', value: '400' },
          { label: 'Vừa (500)', value: '500' },
          { label: 'Hơi đậm (600)', value: '600' },
          { label: 'Đậm (700)', value: '700' },
        ],
      },
      { key: 'color', label: 'Màu chữ', kind: 'colorToken' },
      {
        key: 'align',
        label: 'Căn lề',
        kind: 'select',
        options: [
          { label: 'Căn trái', value: 'left' },
          { label: 'Căn giữa', value: 'center' },
          { label: 'Căn phải', value: 'right' },
          { label: 'Căn đều 2 bên', value: 'justify' },
        ],
      },
      { key: 'lineHeight', label: 'Giãn dòng', kind: 'number', min: 1, max: 2.2, step: 0.05 },
      { key: 'italic', label: 'Chữ in nghiêng', kind: 'boolean' },
    ],
  },
  RichText: {
    type: 'RichText',
    label: 'Danh sách gạch đầu dòng',
    category: 'content',
    description: 'Hiển thị các ý theo từng gạch đầu dòng rõ ràng',
    defaultFrame: { width: 420, height: 'auto', zIndex: 10 },
    defaultContent: '- Xây dựng hệ thống xử lý 10k req/s\n- Tối ưu thời gian phản hồi giảm 40%',
    defaultProps: {
      fontSize: 11.5,
      color: 'text',
      bulletColor: 'accent',
      lineHeight: 1.5,
      gap: 4,
    },
    propDefinitions: [
      { key: 'fontSize', label: 'Cỡ chữ (px)', kind: 'number', min: 8, max: 24, step: 0.5 },
      { key: 'color', label: 'Màu chữ', kind: 'colorToken' },
      { key: 'bulletColor', label: 'Màu dấu chấm đầu dòng', kind: 'colorToken' },
      { key: 'lineHeight', label: 'Giãn dòng', kind: 'number', min: 1.1, max: 2.2, step: 0.05 },
      { key: 'gap', label: 'Khoảng cách giữa các ý', kind: 'number', min: 0, max: 16, step: 1 },
    ],
  },
  ContactItem: {
    type: 'ContactItem',
    label: 'Mục liên hệ',
    category: 'content',
    description: 'Dòng liên hệ kèm biểu tượng và liên kết khi xuất PDF',
    defaultFrame: { width: 210, height: 'auto', zIndex: 12 },
    defaultContent: '{{basics.email}}',
    defaultProps: {
      icon: 'mail',
      href: '',
      fontSize: 11,
      color: 'onPrimary',
      iconColor: 'accent',
      gap: 8,
    },
    propDefinitions: [
      {
        key: 'icon',
        label: 'Biểu tượng',
        kind: 'select',
        options: [
          { label: 'Email', value: 'mail' },
          { label: 'Điện thoại', value: 'phone' },
          { label: 'Địa chỉ', value: 'map-pin' },
          { label: 'GitHub', value: 'github' },
          { label: 'LinkedIn', value: 'linkedin' },
          { label: 'Website', value: 'globe' },
        ],
      },
      { key: 'href', label: 'Đường dẫn liên kết (tùy chọn)', kind: 'text' },
      { key: 'fontSize', label: 'Cỡ chữ (px)', kind: 'number', min: 8, max: 20, step: 0.5 },
      { key: 'color', label: 'Màu chữ', kind: 'colorToken' },
      { key: 'iconColor', label: 'Màu biểu tượng', kind: 'colorToken' },
      { key: 'gap', label: 'Khoảng cách biểu tượng', kind: 'number', min: 2, max: 16, step: 1 },
    ],
  },
  BadgeList: {
    type: 'BadgeList',
    label: 'Thẻ Kỹ năng',
    category: 'data',
    description: 'Hiển thị danh sách kỹ năng dạng thẻ tag tự động xuống dòng',
    defaultFrame: { width: 220, height: 'auto', zIndex: 10 },
    defaultContent: 'TypeScript, React, NestJS, MongoDB',
    defaultProps: {
      fontSize: 10.5,
      background: 'accent',
      color: 'onPrimary',
      borderColor: 'transparent',
      radius: 4,
      gap: 6,
      paddingX: 8,
      paddingY: 3,
    },
    propDefinitions: [
      { key: 'fontSize', label: 'Cỡ chữ (px)', kind: 'number', min: 8, max: 18, step: 0.5 },
      { key: 'background', label: 'Màu nền thẻ', kind: 'colorToken' },
      { key: 'color', label: 'Màu chữ thẻ', kind: 'colorToken' },
      { key: 'borderColor', label: 'Màu viền thẻ', kind: 'colorToken' },
      { key: 'radius', label: 'Bo góc thẻ (px)', kind: 'number', min: 0, max: 24, step: 1 },
      { key: 'gap', label: 'Khoảng cách giữa các thẻ', kind: 'number', min: 2, max: 16, step: 1 },
    ],
  },
  Shape: {
    type: 'Shape',
    label: 'Khối nền / Hình học',
    category: 'visual',
    description: 'Khối hình học nền (cột màu, banner đầu trang, khung trang trí)',
    defaultFrame: { width: 250, height: 1123, zIndex: 1 },
    defaultProps: {
      shape: 'rectangle',
      background: 'primary',
      borderColor: 'transparent',
      borderWidth: 0,
      radius: 0,
      opacity: 1,
    },
    propDefinitions: [
      {
        key: 'shape',
        label: 'Hình dạng',
        kind: 'select',
        options: [
          { label: 'Hình chữ nhật', value: 'rectangle' },
          { label: 'Hình tròn / Elip', value: 'ellipse' },
        ],
      },
      { key: 'background', label: 'Màu nền', kind: 'colorToken' },
      { key: 'borderColor', label: 'Màu viền', kind: 'colorToken' },
      { key: 'borderWidth', label: 'Độ dày viền (px)', kind: 'number', min: 0, max: 10, step: 1 },
      { key: 'radius', label: 'Bo góc (px)', kind: 'number', min: 0, max: 100, step: 2 },
      { key: 'opacity', label: 'Độ mờ đục', kind: 'number', min: 0.05, max: 1, step: 0.05 },
    ],
  },
  Divider: {
    type: 'Divider',
    label: 'Đường kẻ phân cách',
    category: 'visual',
    description: 'Đường kẻ ngang phân tách các mục',
    defaultFrame: { width: 460, height: 2, zIndex: 8 },
    defaultProps: {
      color: 'accent',
      thickness: 2,
      style: 'solid',
    },
    propDefinitions: [
      { key: 'color', label: 'Màu đường kẻ', kind: 'colorToken' },
      { key: 'thickness', label: 'Độ dày (px)', kind: 'number', min: 1, max: 12, step: 1 },
      {
        key: 'style',
        label: 'Kiểu đường kẻ',
        kind: 'select',
        options: [
          { label: 'Nét liền', value: 'solid' },
          { label: 'Nét đứt', value: 'dashed' },
          { label: 'Nét chấm', value: 'dotted' },
        ],
      },
    ],
  },
  Image: {
    type: 'Image',
    label: 'Hình ảnh / Ảnh đại diện',
    category: 'visual',
    description: 'Ảnh đại diện hoặc logo dự án',
    defaultFrame: { width: 110, height: 110, zIndex: 12 },
    defaultProps: {
      src: '',
      fit: 'cover',
      radius: 9999,
      borderColor: 'accent',
      borderWidth: 2,
    },
    propDefinitions: [
      { key: 'src', label: 'Đường dẫn ảnh (URL)', kind: 'text' },
      {
        key: 'fit',
        label: 'Cách hiển thị ảnh',
        kind: 'select',
        options: [
          { label: 'Lấp đầy khung', value: 'cover' },
          { label: 'Hiển thị trọn ảnh', value: 'contain' },
        ],
      },
      { key: 'radius', label: 'Bo góc (px)', kind: 'number', min: 0, max: 9999, step: 4 },
      { key: 'borderColor', label: 'Màu viền', kind: 'colorToken' },
      { key: 'borderWidth', label: 'Độ dày viền (px)', kind: 'number', min: 0, max: 8, step: 1 },
    ],
  },
  Container: {
    type: 'Container',
    label: 'Khung mục / Bố cục',
    category: 'layout',
    description: 'Khung chứa các thành phần tự xếp hàng ngang hoặc dọc',
    defaultFrame: { width: 460, height: 'auto', zIndex: 6 },
    defaultProps: {
      direction: 'column',
      gap: 8,
      padding: 0,
      align: 'stretch',
      justify: 'flex-start',
      background: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      radius: 0,
    },
    propDefinitions: [
      {
        key: 'direction',
        label: 'Hướng sắp xếp',
        kind: 'select',
        options: [
          { label: 'Xếp dọc (Trên xuống dưới)', value: 'column' },
          { label: 'Xếp ngang (Trái sang phải)', value: 'row' },
        ],
      },
      { key: 'gap', label: 'Khoảng cách giữa các mục (px)', kind: 'number', min: 0, max: 40, step: 2 },
      { key: 'padding', label: 'Khoảng đệm bên trong (px)', kind: 'number', min: 0, max: 40, step: 2 },
      { key: 'background', label: 'Màu nền khung', kind: 'colorToken' },
      { key: 'borderColor', label: 'Màu viền khung', kind: 'colorToken' },
      { key: 'borderWidth', label: 'Độ dày viền (px)', kind: 'number', min: 0, max: 6, step: 1 },
      { key: 'radius', label: 'Bo góc (px)', kind: 'number', min: 0, max: 32, step: 2 },
    ],
  },
  Group: {
    type: 'Group',
    label: 'Nhóm tự do',
    category: 'layout',
    description: 'Nhóm nhiều khối để di chuyển cùng nhau',
    defaultFrame: { width: 300, height: 200, zIndex: 5 },
    defaultProps: {},
    propDefinitions: [],
  },
  Repeater: {
    type: 'Repeater',
    label: 'Danh sách lặp tự động',
    category: 'data',
    description: 'Tự động hiển thị từng mục kinh nghiệm, dự án hoặc học vấn theo dữ liệu',
    defaultFrame: { width: 470, height: 'auto', zIndex: 10 },
    defaultProps: {
      gap: 12,
      direction: 'column',
      emptyText: 'Chưa có mục dữ liệu nào',
    },
    propDefinitions: [
      { key: 'gap', label: 'Khoảng cách giữa các mục (px)', kind: 'number', min: 2, max: 36, step: 2 },
      {
        key: 'direction',
        label: 'Hướng hiển thị',
        kind: 'select',
        options: [
          { label: 'Xếp dọc', value: 'column' },
          { label: 'Xếp ngang', value: 'row' },
        ],
      },
    ],
  },
};
