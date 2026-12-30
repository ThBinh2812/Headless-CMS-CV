import { TagSuggestionGroup } from '../../components/TagListInput';

export const HEADLINE_QUICK_PICKS = [
  'Full-Stack Developer',
  'Frontend Developer',
  'Backend Developer',
  'Mobile Developer',
  'IT Business Analyst',
  'UI/UX Designer',
  'Data Analyst',
  'QA / Automation Tester',
  'DevOps Engineer',
  'AI / ML Engineer',
];

export const LOCATION_QUICK_PICKS = [
  'TP. Hồ Chí Minh, Việt Nam',
  'Hà Nội, Việt Nam',
  'Đà Nẵng, Việt Nam',
  'Cần Thơ, Việt Nam',
  'Làm việc từ xa (Remote)',
];

export const SKILL_SUGGESTION_GROUPS: TagSuggestionGroup[] = [
  {
    id: 'frontend',
    label: 'Frontend',
    items: [
      'TypeScript',
      'JavaScript',
      'React',
      'Next.js',
      'Vue.js',
      'Angular',
      'Tailwind CSS',
      'HTML5 / CSS3',
      'Redux / Zustand',
      'React Native',
      'Flutter',
    ],
  },
  {
    id: 'backend',
    label: 'Backend',
    items: [
      'Node.js',
      'NestJS',
      'Express.js',
      'Java',
      'Spring Boot',
      'Python',
      'FastAPI',
      'Django',
      'Go',
      'C# / .NET',
      'REST API',
      'GraphQL',
      'Microservices',
    ],
  },
  {
    id: 'db_devops',
    label: 'DB & DevOps',
    items: [
      'MongoDB',
      'PostgreSQL',
      'MySQL',
      'Redis',
      'Docker',
      'Kubernetes',
      'Git / GitHub',
      'CI/CD',
      'AWS',
      'Linux',
      'Nginx',
    ],
  },
  {
    id: 'ai_data',
    label: 'AI & Data',
    items: [
      'LangChain',
      'LLM / AI Agents',
      'RAG',
      'Playwright',
      'SQL',
      'Power BI',
      'Pandas',
      'Machine Learning',
      'Prompt Engineering',
    ],
  },
  {
    id: 'product_ba',
    label: 'BA & Thiết kế',
    items: [
      'Business Analysis',
      'UML / BPMN',
      'URS / FRS / SRS',
      'Figma',
      'Wireframing',
      'Jira / Confluence',
      'Agile / Scrum',
      'Product Management',
    ],
  },
  {
    id: 'soft_skills',
    label: 'Kỹ năng mềm',
    items: [
      'Làm việc nhóm',
      'Giải quyết vấn đề',
      'Giao tiếp & Thuyết trình',
      'Quản lý thời gian',
      'Tự học công nghệ mới',
      'Tư duy hệ thống',
    ],
  },
];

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
