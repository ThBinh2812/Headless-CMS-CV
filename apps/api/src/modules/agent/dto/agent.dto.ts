import { CvDocumentState, CvLanguageCode } from '@cv-cms/shared';

export type ProgressCallback = (event: {
  step: string;
  detail: string;
  data?: any;
}) => void;

export interface CopilotHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface CopilotCurrentState {
  title?: string;
  templateSlug?: string;
  theme?: CvDocumentState['theme'];
  dataStore?: Record<string, any>;
  pages?: CvDocumentState['pages'];
  nodes?: CvDocumentState['nodes'];
}

export interface SyncGithubRepoDto {
  owner?: string;
  repo?: string;
  repoUrl?: string;
  username?: string;
}

export interface GenerateCvDto {
  jobTitle?: string;
  company?: string;
  jdText?: string;
  jdUrl?: string;
  templateSlug?: string;
  language?: 'vi' | 'en';
  githubRepos?: Array<{ owner: string; repo: string }>;
  additionalNotes?: string;
}

export interface CopilotEditDto {
  instruction: string;
  selectedNodeId?: string;
  currentState?: CopilotCurrentState;
  history?: CopilotHistoryItem[];
  autoApply?: boolean;
}

export interface TranslateCvDto {
  targetLanguage: CvLanguageCode;
  scope: 'full' | 'node';
  nodeId?: string;
  currentState?: CopilotCurrentState;
}
