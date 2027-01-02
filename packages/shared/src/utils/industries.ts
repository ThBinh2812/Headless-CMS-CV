export type CareerIndustryId =
  | 'it'
  | 'business'
  | 'marketing'
  | 'finance'
  | 'design'
  | 'hr_admin'
  | 'general';

export interface CareerIndustryMeta {
  id: CareerIndustryId;
  label: string;
  shortLabel: string;
  description: string;
  supportsGithub: boolean;
  projectTabLabel: string;
  projectHeading: string;
  projectSubtitle: string;
  projectNamePlaceholder: string;
  projectTechLabel: string;
  projectTechPlaceholder: string;
  projectLinkLabel: string;
  projectLinkPlaceholder: string;
  expRolePlaceholder: string;
  expCompanyPlaceholder: string;
  eduDegreePlaceholder: string;
  eduSchoolPlaceholder: string;
  websiteLabel: string;
  websitePlaceholder: string;
}

export const CAREER_INDUSTRIES: CareerIndustryMeta[] = [
  {
    id: 'it',
    label: 'Công nghệ thông tin',
    shortLabel: 'IT & Phần mềm',
    description: 'Lập trình, AI/Data, BA, QA, DevOps, Quản trị hệ thống',
    supportsGithub: true,
    projectTabLabel: 'Dự án & GitHub',
    projectHeading: 'Dự án cá nhân & GitHub',
    projectSubtitle:
      'Quét nhanh dự án từ kho mã nguồn GitHub công khai hoặc thêm dự án kỹ thuật thủ công.',
    projectNamePlaceholder: 'VD: ModuCV — Nền tảng tạo CV thông minh',
    projectTechLabel: 'Công nghệ sử dụng',
    projectTechPlaceholder: 'VD: TypeScript · React · NestJS · MongoDB',
    projectLinkLabel: 'Link GitHub / Demo (tùy chọn)',
    projectLinkPlaceholder: 'https://github.com/username/ten-du-an',
    expRolePlaceholder: 'VD: Full-Stack Software Engineer',
    expCompanyPlaceholder: 'VD: Công ty Công nghệ NovaTech',
    eduDegreePlaceholder: 'VD: Kỹ sư Kỹ thuật Phần mềm',
    eduSchoolPlaceholder: 'VD: Đại học Bách Khoa TP.HCM',
    websiteLabel: 'Website / Portfolio',
    websitePlaceholder: 'https://portfolio.dev',
  },
  {
    id: 'business',
    label: 'Kinh doanh & Bán hàng',
    shortLabel: 'Kinh doanh / Sales',
    description: 'Sales B2B/B2C, Telesale, Phát triển thị trường, Chăm sóc khách hàng',
    supportsGithub: false,
    projectTabLabel: 'Dự án & Thành tựu',
    projectHeading: 'Dự án kinh doanh & Thành tựu nổi bật',
    projectSubtitle:
      'Lưu lại các chiến dịch doanh số, hợp đồng trọng điểm hoặc kế hoạch mở rộng thị trường.',
    projectNamePlaceholder: 'VD: Mở rộng tệp khách hàng doanh nghiệp khu vực miền Nam',
    projectTechLabel: 'Công cụ & Kỹ năng áp dụng',
    projectTechPlaceholder: 'VD: CRM HubSpot · Salesforce · Đàm phán B2B · Excel',
    projectLinkLabel: 'Link hồ sơ / Tài liệu minh chứng (tùy chọn)',
    projectLinkPlaceholder: 'https://drive.google.com/...',
    expRolePlaceholder: 'VD: Chuyên viên Kinh doanh B2B / Account Executive',
    expCompanyPlaceholder: 'VD: Công ty Cổ phần Giải pháp Doanh nghiệp ABC',
    eduDegreePlaceholder: 'VD: Cử nhân Quản trị Kinh doanh',
    eduSchoolPlaceholder: 'VD: Đại học Kinh tế TP.HCM (UEH)',
    websiteLabel: 'Website / Hồ sơ trực tuyến',
    websitePlaceholder: 'https://your-profile.com',
  },
  {
    id: 'marketing',
    label: 'Marketing & Truyền thông',
    shortLabel: 'Marketing / PR',
    description: 'Digital Marketing, Content, Brand, Performance Ads, Social Media',
    supportsGithub: false,
    projectTabLabel: 'Chiến dịch & Portfolio',
    projectHeading: 'Chiến dịch Marketing & Portfolio',
    projectSubtitle:
      'Tổng hợp các chiến dịch truyền thông, tăng trưởng thương hiệu và kết quả nổi bật.',
    projectNamePlaceholder: 'VD: Chiến dịch ra mắt sản phẩm mới Q4/2025',
    projectTechLabel: 'Kênh & Công cụ triển khai',
    projectTechPlaceholder: 'VD: Meta Ads · Google Analytics 4 · SEO · TikTok · Canva',
    projectLinkLabel: 'Link Portfolio / Báo cáo chiến dịch (tùy chọn)',
    projectLinkPlaceholder: 'https://notion.so/... hoặc link bài viết',
    expRolePlaceholder: 'VD: Digital Marketing Executive',
    expCompanyPlaceholder: 'VD: Agency Truyền thông Sáng tạo XYZ',
    eduDegreePlaceholder: 'VD: Cử nhân Marketing / Truyền thông',
    eduSchoolPlaceholder: 'VD: Đại học Kinh tế Quốc dân (NEU)',
    websiteLabel: 'Portfolio / Blog cá nhân',
    websitePlaceholder: 'https://your-portfolio.notion.site',
  },
  {
    id: 'finance',
    label: 'Tài chính — Kế toán',
    shortLabel: 'Tài chính / Kế toán',
    description: 'Kế toán tổng hợp, Kiểm toán, Phân tích tài chính, Ngân hàng',
    supportsGithub: false,
    projectTabLabel: 'Dự án & Nghiệp vụ',
    projectHeading: 'Dự án Tài chính & Nghiệp vụ nổi bật',
    projectSubtitle:
      'Ghi lại các kỳ quyết toán, chuẩn hóa hệ thống báo cáo hoặc dự án tối ưu chi phí.',
    projectNamePlaceholder: 'VD: Chuẩn hóa quy trình đối soát công nợ & báo cáo quản trị',
    projectTechLabel: 'Phần mềm & Nghiệp vụ áp dụng',
    projectTechPlaceholder: 'VD: MISA · SAP ERP · Excel nâng cao · Power BI · VAS/IFRS',
    projectLinkLabel: 'Link tài liệu / Chứng nhận (tùy chọn)',
    projectLinkPlaceholder: 'https://...',
    expRolePlaceholder: 'VD: Kế toán Tổng hợp / Chuyên viên Phân tích Tài chính',
    expCompanyPlaceholder: 'VD: Công ty TNHH Kiểm toán & Tư vấn Tài chính',
    eduDegreePlaceholder: 'VD: Cử nhân Kế toán — Kiểm toán',
    eduSchoolPlaceholder: 'VD: Học viện Tài chính / ĐH Ngân hàng',
    websiteLabel: 'Website / Hồ sơ cá nhân',
    websitePlaceholder: 'https://...',
  },
  {
    id: 'design',
    label: 'Thiết kế & Sáng tạo',
    shortLabel: 'Thiết kế / Creative',
    description: 'UI/UX, Graphic Design, Video Editor, Kiến trúc, Nội thất',
    supportsGithub: false,
    projectTabLabel: 'Dự án & Portfolio',
    projectHeading: 'Dự án Thiết kế & Portfolio',
    projectSubtitle:
      'Trình bày các bộ nhận diện, sản phẩm giao diện hoặc dự án sáng tạo tiêu biểu của bạn.',
    projectNamePlaceholder: 'VD: Tái thiết kế ứng dụng đặt lịch chăm sóc sức khỏe',
    projectTechLabel: 'Công cụ thiết kế',
    projectTechPlaceholder: 'VD: Figma · Adobe Illustrator · Photoshop · After Effects',
    projectLinkLabel: 'Link Behance / Dribbble / Figma (tùy chọn)',
    projectLinkPlaceholder: 'https://behance.net/gallery/...',
    expRolePlaceholder: 'VD: UI/UX Designer / Graphic Designer',
    expCompanyPlaceholder: 'VD: Studio Thiết kế Creative Lab',
    eduDegreePlaceholder: 'VD: Cử nhân Thiết kế Đồ họa / Kiến trúc',
    eduSchoolPlaceholder: 'VD: Đại học Kiến trúc TP.HCM',
    websiteLabel: 'Behance / Dribbble / Portfolio',
    websitePlaceholder: 'https://behance.net/ten-cua-ban',
  },
  {
    id: 'hr_admin',
    label: 'Nhân sự & Vận hành',
    shortLabel: 'Nhân sự / Hành chính',
    description: 'Tuyển dụng (TA), C&B, HRBP, Hành chính văn phòng, Quản lý vận hành',
    supportsGithub: false,
    projectTabLabel: 'Dự án & Sáng kiến',
    projectHeading: 'Dự án Nhân sự & Sáng kiến vận hành',
    projectSubtitle:
      'Lưu các chương trình tuyển dụng, gắn kết nhân sự, đào tạo hoặc tối ưu quy trình nội bộ.',
    projectNamePlaceholder: 'VD: Xây dựng quy trình Onboarding rút ngắn 40% thời gian hòa nhập',
    projectTechLabel: 'Công cụ & Chuyên môn',
    projectTechPlaceholder: 'VD: Tuyển dụng Mass/Tech · C&B · Luật Lao động · Base HRM',
    projectLinkLabel: 'Link tài liệu tham khảo (tùy chọn)',
    projectLinkPlaceholder: 'https://...',
    expRolePlaceholder: 'VD: Chuyên viên Nhân sự Tổng hợp / Talent Acquisition',
    expCompanyPlaceholder: 'VD: Tập đoàn Thương mại & Dịch vụ',
    eduDegreePlaceholder: 'VD: Cử nhân Quản trị Nhân lực',
    eduSchoolPlaceholder: 'VD: Đại học Lao động — Xã hội',
    websiteLabel: 'Website / Hồ sơ trực tuyến',
    websitePlaceholder: 'https://...',
  },
  {
    id: 'general',
    label: 'Đa ngành / Lĩnh vực khác',
    shortLabel: 'Đa ngành / Khác',
    description: 'Giáo dục, Y tế, Logistics, Kỹ thuật, Du lịch — Nhà hàng, Sinh viên mới ra trường',
    supportsGithub: false,
    projectTabLabel: 'Dự án & Hoạt động',
    projectHeading: 'Dự án, Nghiên cứu & Hoạt động nổi bật',
    projectSubtitle:
      'Lưu các đồ án, dự án thực tế, nghiên cứu khoa học hoặc hoạt động ngoại khóa ấn tượng.',
    projectNamePlaceholder: 'VD: Đề tài nghiên cứu / Dự án cải tiến quy trình vận hành',
    projectTechLabel: 'Kỹ năng & Công cụ áp dụng',
    projectTechPlaceholder: 'VD: Quản lý dự án · Microsoft Office · Phân tích số liệu',
    projectLinkLabel: 'Link minh chứng / Sản phẩm (tùy chọn)',
    projectLinkPlaceholder: 'https://...',
    expRolePlaceholder: 'VD: Chuyên viên Vận hành / Giảng viên / Kỹ sư hiện trường',
    expCompanyPlaceholder: 'VD: Tên doanh nghiệp hoặc tổ chức',
    eduDegreePlaceholder: 'VD: Cử nhân / Kỹ sư chuyên ngành của bạn',
    eduSchoolPlaceholder: 'VD: Tên trường Đại học / Cao đẳng',
    websiteLabel: 'Website / Liên kết cá nhân',
    websitePlaceholder: 'https://...',
  },
];

export function getCareerIndustry(id?: string): CareerIndustryMeta {
  return CAREER_INDUSTRIES.find((item) => item.id === id) || CAREER_INDUSTRIES[CAREER_INDUSTRIES.length - 1];
}
