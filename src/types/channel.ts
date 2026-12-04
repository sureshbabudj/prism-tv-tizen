/**
 * Numeric quality tiers ordered from highest to lowest resolution.
 * Used for deterministic stream ranking and automatic failover.
 */
export type QualityScore = 1080 | 720 | 576 | 480 | 360 | 0;

export type QualityLabel = '1080p' | '720p' | '576p' | '480p' | '360p' | 'SD';

export const QUALITY_SCORE_MAP: Record<QualityLabel, QualityScore> = {
  '1080p': 1080,
  '720p': 720,
  '576p': 576,
  '480p': 480,
  '360p': 360,
  SD: 0,
};

export type GenreId =
  | 'news'
  | 'music'
  | 'entertainment'
  | 'movies'
  | 'sports'
  | 'kids'
  | 'documentary'
  | 'general';

export type NavTabId =
  | 'home'
  | 'tamil'
  | 'english'
  | 'other-languages'
  | 'favorites'
  | 'search';

/**
 * Individual playable stream variant belonging to a unified channel.
 */
export interface StreamSource {
  url: string;
  quality: QualityLabel;
  qualityScore: QualityScore;
  title?: string;
  httpReferrer?: string;
  userAgent?: string;
  labels?: string[];
  isGeoBlocked?: boolean;
}

/**
 * Deduplicated channel entity with streams sorted highest-to-lowest quality.
 */
export interface GroupedChannel {
  id: string;
  name: string;
  logo?: string;
  country?: string;
  languages: string[];
  categories: string[];
  primaryGenre: GenreId;
  bestQuality: QualityLabel;
  bestQualityScore: QualityScore;
  streams: StreamSource[];
}

export interface LanguageInfo {
  code: string;
  name: string;
}

export interface LanguageSummary extends LanguageInfo {
  channelCount: number;
}

export interface CategoryInfo {
  id: string;
  name: string;
}

export interface CatalogSnapshot {
  channels: GroupedChannel[];
  availableLanguages: LanguageSummary[];
  categories: CategoryInfo[];
  updatedAt: number;
}

/**
 * Raw iptv-org API record shapes (`channels.json`, `streams.json`, `feeds.json`, `logos.json`, `categories.json`, `languages.json`).
 */
export interface RawChannel {
  id: string;
  name: string;
  alt_names?: string[];
  network?: string | null;
  country: string;
  categories: string[];
  is_nsfw: boolean;
  closed?: string | null;
  replaced_by?: string | null;
  logo?: string | null;
  languages?: string[];
}

export interface RawFeed {
  channel: string;
  id: string;
  name: string;
  is_main?: boolean;
  languages?: string[];
  format?: string | null;
}

export interface RawLogo {
  channel: string;
  feed?: string | null;
  in_use?: boolean;
  width?: number;
  height?: number;
  format?: string | null;
  url: string;
}

export interface RawStream {
  channel: string | null;
  feed?: string | null;
  title?: string;
  url: string;
  quality?: string | null;
  referrer?: string | null;
  user_agent?: string | null;
  labels?: string[];
  status?: string;
}

export interface RawBlocklistEntry {
  channel: string;
  reason?: string;
  ref?: string;
}

export interface RawCategory {
  id: string;
  name: string;
}

export interface RawLanguage {
  code: string;
  name: string;
}
