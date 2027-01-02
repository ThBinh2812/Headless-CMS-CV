import { CareerIndustryId } from '@cv-cms/shared';
import { TagSuggestionGroup } from '../../components/TagListInput';

export const INDUSTRY_HEADLINES: Record<CareerIndustryId, string[]> = {
  it: [
    'Full-Stack Developer',
    'Frontend Developer',
    'Backend Developer',
    'Mobile Developer',
    'IT Business Analyst',
    'Data Analyst',
    'QA / Automation Tester',
    'DevOps Engineer',
    'AI / ML Engineer',
    'IT Support / ERP Specialist',
  ],
  business: [
    'Chuyên viên Kinh doanh (B2B)',
    'Account Executive',
    'Nhân viên Tư vấn & Telesale',
    'Business Development (BD)',
    'Chuyên viên Chăm sóc Khách hàng',
    'Trưởng nhóm Kinh doanh',
    'Key Account Manager',
    'Quản lý Cửa hàng / Bán lẻ',
  ],
  marketing: [
    'Digital Marketing Executive',
    'Content Marketing / Copywriter',
    'Performance Ads Specialist',
    'Social Media Manager',
    'Brand Executive',
    'SEO / SEM Specialist',
    'PR & Truyền thông',
    'Trade Marketing',
  ],
  finance: [
    'Kế toán Tổng hợp',
    'Kế toán Công nợ / Thuế',
    'Chuyên viên Kiểm toán',
    'Chuyên viên Phân tích Tài chính',
    'Chuyên viên Quan hệ Khách hàng (Ngân hàng)',
    'Kiểm soát Nội bộ',
    'Chuyên viên Tín dụng',
  ],
  design: [
    'UI/UX Designer',
    'Product Designer',
    'Graphic Designer',
    'Brand Identity Designer',
    'Video Editor / Motion Designer',
    'Kiến trúc sư / Thiết kế Nội thất',
    '3D Artist / Illustrator',
  ],
  hr_admin: [
    'Chuyên viên Tuyển dụng (TA)',
    'Chuyên viên Nhân sự Tổng hợp (HR Generalist)',
    'Chuyên viên C&B (Lương & Phúc lợi)',
    'HRBP (HR Business Partner)',
    'Hành chính Văn phòng',
    'Trợ lý Giám đốc / Thư ký',
    'Chuyên viên Đào tạo & Phát triển (L&D)',
  ],
  general: [
    'Chuyên viên Vận hành',
    'Nhân viên Xuất nhập khẩu / Logistics',
    'Giảng viên / Giáo viên',
    'Kỹ sư Cơ khí / Điện / Xây dựng',
    'Chuyên viên Pháp chế',
    'Điều phối Dự án',
    'Thực tập sinh / Sinh viên mới ra trường',
  ],
};

export const INDUSTRY_SUMMARY_STARTERS: Record<
  CareerIndustryId,
  Array<{ label: string; text: string }>
> = {
  it: [
    {
      label: 'Lập trình viên 1–3 năm',
      text: 'Kỹ sư phần mềm có kinh nghiệm phát triển ứng dụng web hiện đại, thành thạo thiết kế API, tối ưu cơ sở dữ liệu và phối hợp theo quy trình Agile. Mong muốn đóng góp giải pháp ổn định, sạch mã nguồn và giàu trải nghiệm người dùng.',
    },
    {
      label: 'Sinh viên / Fresher IT',
      text: 'Sinh viên tốt nghiệp chuyên ngành Công nghệ Thông tin, có nền tảng vững về cấu trúc dữ liệu, phát triển web và kinh nghiệm thực chiến qua các dự án thực tế. Tư duy giải quyết vấn đề tốt, sẵn sàng học hỏi nhanh công nghệ mới.',
    },
  ],
  business: [
    {
      label: 'Sales B2B / Tư vấn',
      text: 'Chuyên viên kinh doanh năng động với thế mạnh tìm kiếm khách hàng mới, tư vấn giải pháp sát nhu cầu và duy trì quan hệ đối tác dài hạn. Luôn chủ động bám sát chỉ tiêu doanh số (KPI) và mang lại tăng trưởng bền vững.',
    },
    {
      label: 'Chăm sóc khách hàng',
      text: 'Tận tâm trong việc đồng hành cùng khách hàng từ giai đoạn tư vấn đến hậu mãi, xử lý linh hoạt tình huống phát sinh giúp nâng cao tỷ lệ hài lòng và gia hạn hợp đồng.',
    },
  ],
  marketing: [
    {
      label: 'Digital / Performance',
      text: 'Chuyên viên Digital Marketing có tư duy dữ liệu, kinh nghiệm lập kế hoạch và tối ưu chiến dịch đa kênh (Facebook, Google, TikTok, SEO) nhằm tối ưu chi phí chuyển đổi và gia tăng nhận diện thương hiệu.',
    },
    {
      label: 'Content / Brand',
      text: 'Sáng tạo nội dung truyền thông đa định dạng, nhạy bén xu hướng thị trường và nắm vững hành trình khách hàng để biến thông điệp thương hiệu thành tương tác và doanh thu thực tế.',
    },
  ],
  finance: [
    {
      label: 'Kế toán / Thuế',
      text: 'Kế toán cẩn trọng, nắm vững chuẩn mực kế toán Việt Nam (VAS) và quy định thuế hiện hành. Thành thạo phần mềm kế toán, lập báo cáo tài chính đúng hạn và kiểm soát chặt chẽ chứng từ, dòng tiền.',
    },
    {
      label: 'Phân tích Tài chính',
      text: 'Chuyên viên tài chính có khả năng tổng hợp số liệu, xây dựng mô hình dự báo ngân sách và đánh giá hiệu quả đầu tư hỗ trợ ban lãnh đạo ra quyết định kịp thời.',
    },
  ],
  design: [
    {
      label: 'UI/UX & Product',
      text: 'Nhà thiết kế sản phẩm số tập trung vào trải nghiệm người dùng mạch lạc và hệ thống thiết kế đồng bộ (Design System). Có kinh nghiệm từ nghiên cứu người dùng, wireframe đến prototype tương tác.',
    },
    {
      label: 'Graphic / Creative',
      text: 'Nhà thiết kế sáng tạo giàu thẩm mỹ, có kinh nghiệm xây dựng bộ nhận diện thương hiệu, ấn phẩm truyền thông số và in ấn đảm bảo đúng định vị và tiến độ chiến dịch.',
    },
  ],
  hr_admin: [
    {
      label: 'Nhân sự / Tuyển dụng',
      text: 'Chuyên viên nhân sự nhạy bén trong việc thu hút nhân tài, chuẩn hóa quy trình tuyển dụng và xây dựng môi trường làm việc gắn kết. Am hiểu Luật Lao động và phối hợp hiệu quả giữa các phòng ban.',
    },
    {
      label: 'Hành chính / Vận hành',
      text: 'Cẩn thận, tổ chức công việc khoa học trong quản lý văn phòng, hồ sơ hành chính, hậu cần sự kiện và điều phối quy trình nội bộ giúp doanh nghiệp vận hành trơn tru.',
    },
  ],
  general: [
    {
      label: 'Ứng viên có kinh nghiệm',
      text: 'Chuyên viên trách nhiệm, có kỹ năng lập kế hoạch, phối hợp đội nhóm và giải quyết vấn đề hiệu quả. Luôn hướng tới chất lượng công việc cao và mang lại giá trị thiết thực cho tổ chức.',
    },
    {
      label: 'Mới ra trường / Chuyển ngành',
      text: 'Ứng viên cầu tiến, chủ động học hỏi nhanh và có nền tảng kiến thức chuyên môn vững vàng. Sẵn sàng đảm nhận thử thách mới và đóng góp tích cực vào mục tiêu chung của đội ngũ.',
    },
  ],
};

export const INDUSTRY_ACHIEVEMENT_CHIPS: Record<CareerIndustryId, string[]> = {
  it: [
    'Phát triển và tối ưu tính năng chính giúp giảm ...% thời gian tải trang',
    'Thiết kế API & cơ sở dữ liệu phục vụ ổn định hơn ... người dùng',
    'Viết unit test và tự động hóa quy trình triển khai (CI/CD)',
    'Phối hợp nhóm Agile/Scrum hoàn thành đúng tiến độ ... sprint liên tiếp',
  ],
  business: [
    'Đạt ...% chỉ tiêu doanh số quý, mang về ... khách hàng mới mỗi tháng',
    'Tư vấn giải pháp và chốt thành công hợp đồng trị giá ... triệu VNĐ',
    'Duy trì tỷ lệ khách hàng quay lại / gia hạn đạt ...%',
    'Quản lý và cập nhật dữ liệu phễu khách hàng trên hệ thống CRM',
  ],
  marketing: [
    'Lập kế hoạch & vận hành chiến dịch đa kênh tăng ...% lượt tiếp cận tự nhiên',
    'Tối ưu ngân sách quảng cáo giúp giảm ...% chi phí trên mỗi chuyển đổi (CPA)',
    'Sản xuất hơn ... nội dung/tháng đạt tỷ lệ tương tác trung bình ...%',
    'Phân tích dữ liệu Google Analytics / Meta Insights để tối ưu phễu khách hàng',
  ],
  finance: [
    'Hạch toán chính xác chứng từ, lập báo cáo tài chính và tờ khai thuế đúng hạn 100%',
    'Đối soát công nợ định kỳ giúp rút ngắn ... ngày vòng quay thu hồi công nợ',
    'Xây dựng bảng theo dõi ngân sách giúp tối ưu ...% chi phí vận hành',
    'Phối hợp kiểm toán độc lập hoàn tất kỳ quyết toán không có sai sót trọng yếu',
  ],
  design: [
    'Thiết kế lại luồng trải nghiệm chính giúp tăng ...% tỷ lệ hoàn thành thao tác',
    'Xây dựng Design System thống nhất giúp rút ngắn ...% thời gian bàn giao Dev',
    'Hoàn thiện bộ nhận diện thương hiệu và hơn ... ấn phẩm truyền thông',
    'Thực hiện khảo sát & kiểm thử người dùng để tinh chỉnh giao diện trực quan hơn',
  ],
  hr_admin: [
    'Tuyển dụng thành công ... vị trí/quý, rút ngắn ...% thời gian lấp đầy nhân sự',
    'Xây dựng quy trình Onboarding giúp nâng cao tỷ lệ nhân sự vượt thử việc lên ...%',
    'Quản lý chính xác chấm công, tính lương, BHXH và hồ sơ cho ... nhân sự',
    'Tổ chức thành công các chương trình gắn kết và đào tạo nội bộ định kỳ',
  ],
  general: [
    'Chủ trì triển khai công việc đúng tiến độ và đạt chuẩn chất lượng đề ra',
    'Cải tiến quy trình phối hợp giúp tiết kiệm ...% thời gian xử lý mỗi tuần',
    'Phối hợp hiệu quả với các bộ phận liên quan để giải quyết kịp thời phát sinh',
    'Tổng hợp báo cáo định kỳ rõ ràng, hỗ trợ quản lý nắm bắt tình hình nhanh chóng',
  ],
};

export const LOCATION_QUICK_PICKS = [
  'TP. Hồ Chí Minh, Việt Nam',
  'Hà Nội, Việt Nam',
  'Đà Nẵng, Việt Nam',
  'Cần Thơ, Việt Nam',
  'Làm việc từ xa (Remote)',
];

const SKILL_GROUPS_BY_KEY: Record<string, TagSuggestionGroup> = {
  it_core: {
    id: 'it_core',
    label: 'Lập trình & Web',
    items: [
      'TypeScript',
      'JavaScript',
      'React',
      'Next.js',
      'Vue.js',
      'Node.js',
      'NestJS',
      'Java / Spring Boot',
      'Python',
      'C# / .NET',
      'REST API',
      'Tailwind CSS',
    ],
  },
  it_data_ops: {
    id: 'it_data_ops',
    label: 'DB, AI & DevOps',
    items: [
      'SQL / PostgreSQL',
      'MongoDB',
      'MySQL',
      'Docker',
      'Git / GitHub',
      'CI/CD',
      'AWS / Cloud',
      'Power BI',
      'LangChain / AI',
      'Agile / Scrum',
    ],
  },
  business: {
    id: 'business',
    label: 'Kinh doanh & Sales',
    items: [
      'Tư vấn & Chốt đơn B2B',
      'Telesales',
      'Đàm phán thương mại',
      'Phát triển thị trường',
      'Chăm sóc khách hàng',
      'CRM (HubSpot / Salesforce)',
      'Lập kế hoạch KPI',
      'Thuyết trình bán hàng',
      'Quản lý đại lý',
    ],
  },
  marketing: {
    id: 'marketing',
    label: 'Marketing & Content',
    items: [
      'Content Marketing',
      'Copywriting',
      'Facebook / Meta Ads',
      'Google Ads',
      'SEO / SEM',
      'TikTok Marketing',
      'Google Analytics (GA4)',
      'Lập kế hoạch truyền thông',
      'Quản trị thương hiệu',
      'Canva / CapCut',
    ],
  },
  finance: {
    id: 'finance',
    label: 'Tài chính & Kế toán',
    items: [
      'Kế toán Tổng hợp',
      'Khai báo & Quyết toán Thuế',
      'Lập Báo cáo Tài chính',
      'Chuẩn mực VAS / IFRS',
      'MISA / FAST',
      'SAP / Oracle ERP',
      'Kiểm soát Công nợ',
      'Phân tích Tài chính',
      'Excel nâng cao (Pivot / VBA)',
    ],
  },
  design: {
    id: 'design',
    label: 'Thiết kế & Sáng tạo',
    items: [
      'Figma',
      'UI/UX Design',
      'Design System',
      'Adobe Photoshop',
      'Adobe Illustrator',
      'Adobe Premiere / After Effects',
      'Wireframing & Prototyping',
      'Nhận diện thương hiệu',
      'AutoCAD / SketchUp',
    ],
  },
  hr_admin: {
    id: 'hr_admin',
    label: 'Nhân sự & Hành chính',
    items: [
      'Tuyển dụng (Talent Acquisition)',
      'C&B (Lương & Phúc lợi)',
      'Luật Lao động & BHXH',
      'Đào tạo & Phát triển (L&D)',
      'Xây dựng KPI / OKR',
      'Hành chính Văn phòng',
      'Tổ chức Sự kiện Nội bộ',
      'Phần mềm HRM (Base / MISA AMIS)',
    ],
  },
  office: {
    id: 'office',
    label: 'Tin học & Công cụ',
    items: [
      'Microsoft Excel',
      'Microsoft Word',
      'PowerPoint',
      'Google Workspace',
      'Notion / Trello',
      'Phân tích dữ liệu cơ bản',
      'Ứng dụng AI hỗ trợ công việc',
    ],
  },
  soft_skills: {
    id: 'soft_skills',
    label: 'Kỹ năng mềm',
    items: [
      'Giao tiếp & Thuyết trình',
      'Làm việc nhóm',
      'Giải quyết vấn đề',
      'Quản lý thời gian',
      'Tư duy phản biện',
      'Chịu áp lực tốt',
      'Lập kế hoạch & Tổ chức',
    ],
  },
};

const INDUSTRY_GROUP_PRIORITY: Record<CareerIndustryId, string[]> = {
  it: ['it_core', 'it_data_ops', 'design', 'soft_skills', 'office'],
  business: ['business', 'marketing', 'office', 'soft_skills', 'finance'],
  marketing: ['marketing', 'design', 'business', 'office', 'soft_skills'],
  finance: ['finance', 'office', 'business', 'soft_skills', 'it_data_ops'],
  design: ['design', 'marketing', 'it_core', 'soft_skills', 'office'],
  hr_admin: ['hr_admin', 'office', 'soft_skills', 'business', 'finance'],
  general: ['office', 'soft_skills', 'business', 'marketing', 'hr_admin', 'finance', 'it_core', 'design'],
};

export function getSkillGroupsForIndustry(industryId: CareerIndustryId): TagSuggestionGroup[] {
  const keys = INDUSTRY_GROUP_PRIORITY[industryId] || INDUSTRY_GROUP_PRIORITY.general;
  return keys.map((k) => SKILL_GROUPS_BY_KEY[k]).filter(Boolean);
}

export const COMMON_LANGUAGES = [
  'Tiếng Việt',
  'Tiếng Anh',
  'Tiếng Nhật',
  'Tiếng Trung',
  'Tiếng Hàn',
  'Tiếng Pháp',
  'Tiếng Đức',
];

export const LANGUAGE_PROFICIENCY_LEVELS = [
  'Bản ngữ',
  'Thành thạo',
  'Giao tiếp tốt',
  'Đọc hiểu tài liệu chuyên ngành',
  'Cơ bản',
];

export const LANGUAGE_CERTIFICATES: Array<{ id: string; label: string; placeholder: string }> = [
  { id: 'IELTS', label: 'IELTS', placeholder: 'VD: 7.0' },
  { id: 'TOEIC', label: 'TOEIC', placeholder: 'VD: 820' },
  { id: 'TOEFL', label: 'TOEFL', placeholder: 'VD: 95' },
  { id: 'JLPT', label: 'JLPT', placeholder: 'VD: N3' },
  { id: 'HSK', label: 'HSK', placeholder: 'VD: HSK 4' },
  { id: 'TOPIK', label: 'TOPIK', placeholder: 'VD: Cấp 4' },
  { id: 'OTHER', label: 'Khác', placeholder: 'VD: B2, C1...' },
];
