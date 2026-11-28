export type DashboardView =
  | 'dashboard'
  | 'studio'
  | 'bulk'
  | 'settings'
  | 'notices';

export type ThemeMode = 'dark' | 'light';

export interface ConnectedBlog {
  id: string;
  name: string;
  url: string;
}

export type GeminiModelPreference =
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'auto-fallback';

export type PhotoAiMode = 'source-copyright-free' | 'source-clean-gemini-meta';
export type PhotoPlacement = 'post-start' | 'featured-only';

export interface UserWorkspaceConfig {
  ownerId: string;
  displayName: string;
  email: string;
  photoURL?: string;
  selectedBlogId?: string;
  selectedBlogName?: string;
  selectedBlogUrl?: string;
  blogs?: ConnectedBlog[];
  autoIndexEnabled: boolean;
  searchConsoleSiteUrl?: string;
  savedLabels?: string[];
  timezone: string;
  disclaimerUrl?: string;
  contactWhatsapp?: string;
  contactEmail?: string;
  geminiModel?: GeminiModelPreference;
  photoAiMode?: PhotoAiMode;
  photoPlacement?: PhotoPlacement;
  autoCoverPhoto?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PostPublishStatus = 'published' | 'draft' | 'failed';
export type IndexingStatus = 'submitted' | 'indexed' | 'pending' | 'off' | 'failed';

export interface PublishedPostRecord {
  id: string;
  ownerId: string;
  title: string;
  blogId?: string;
  blogName: string;
  bloggerPostId?: string;
  postUrl?: string;
  thumbnailUrl?: string;
  sourceUrl?: string;
  labels?: string[];
  status: PostPublishStatus;
  indexingStatus: IndexingStatus;
  indexingNote?: string;
  seoScore?: number;
  createdAtMs?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ScheduledJobStatus =
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'cancelled';

export interface ScheduledBulkJob {
  id: string;
  ownerId: string;
  sourceUrl: string;
  topicTitle: string;
  blogId?: string;
  blogName: string;
  blogUrl?: string;
  labels?: string[];
  rewriteMode: 'balanced' | 'distinct';
  saveAsDraft: boolean;
  autoIndex: boolean;
  scheduledForIso: string;
  status: ScheduledJobStatus;
  publishedPostUrl?: string;
  indexingStatus?: 'submitted' | 'pending' | 'off' | 'failed';
  errorMessage?: string;
  createdAtMs?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminNotice {
  id: string;
  title: string;
  body: string;
  authorId: string;
  createdAtMs?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SearchConsoleIndexResult {
  indexingStatus: IndexingStatus;
  indexingNote: string;
  sitemapSubmitted: boolean;
  inspectionVerdict?: string;
  indexingApiNotified?: boolean;
}
