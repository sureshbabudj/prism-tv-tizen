import {
  QUALITY_SCORE_MAP,
  type CategoryInfo,
  type GenreId,
  type GroupedChannel,
  type LanguageSummary,
  type QualityLabel,
  type QualityScore,
  type RawBlocklistEntry,
  type RawCategory,
  type RawChannel,
  type RawFeed,
  type RawLanguage,
  type RawLogo,
  type RawStream,
  type StreamSource,
} from '../types/channel';

export interface NormalizationInput {
  channels: RawChannel[];
  streams: RawStream[];
  feeds: RawFeed[];
  logos: RawLogo[];
  categories: RawCategory[];
  languages: RawLanguage[];
  blocklist?: RawBlocklistEntry[];
}

export interface NormalizationOptions {
  /**
   * Optional language code pre-filter (e.g. ['tam', 'eng']).
   * When omitted or empty, all available languages with playable streams are included.
   */
  languageFilter?: string[];
}

export interface NormalizationResult {
  channels: GroupedChannel[];
  availableLanguages: LanguageSummary[];
  categories: CategoryInfo[];
}

const SUFFIX_REGEX =
  /\s*(?:\((?:\d{3,4}[ip]|hd|sd|uhd|4k|geo-blocked|not 24\/7|backup)\)|\[(?:\d{3,4}[ip]|hd|sd|uhd|4k|geo-blocked|not 24\/7)\])+\s*$/i;

const QUALITY_EXTRACT_REGEX = /(1080|720|576|480|360)[ip]?/i;

const GENRE_CATEGORY_MAP: Record<string, GenreId> = {
  news: 'news',
  weather: 'news',
  business: 'news',
  legislative: 'news',
  music: 'music',
  movies: 'movies',
  series: 'movies',
  classic: 'movies',
  sports: 'sports',
  outdoor: 'sports',
  auto: 'sports',
  kids: 'kids',
  animation: 'kids',
  family: 'kids',
  documentary: 'documentary',
  science: 'documentary',
  education: 'documentary',
  culture: 'documentary',
  travel: 'documentary',
  history: 'documentary',
  entertainment: 'entertainment',
  comedy: 'entertainment',
  lifestyle: 'entertainment',
  cooking: 'entertainment',
  relax: 'entertainment',
  shop: 'entertainment',
};

/**
 * Removes trailing resolution or status tags (e.g., "Sun News (1080p)" -> "Sun News").
 */
export function stripResolutionSuffix(name: string): string {
  let cleaned = name.trim();
  while (SUFFIX_REGEX.test(cleaned)) {
    cleaned = cleaned.replace(SUFFIX_REGEX, '').trim();
  }
  return cleaned;
}

/**
 * Normalizes a channel name for fallback deduplication when streams lack a channel ID.
 */
export function normalizeChannelKey(name: string): string {
  return stripResolutionSuffix(name)
    .toLowerCase()
    .replace(/[^a-z0-9\u0b80-\u0bff]+/g, ' ')
    .trim();
}

/**
 * Maps raw stream quality metadata or title tags to a canonical quality label & numeric score.
 */
export function parseQuality(
  rawQuality?: string | null,
  fallbackTitle?: string
): { quality: QualityLabel; qualityScore: QualityScore } {
  const candidate = rawQuality || fallbackTitle || '';
  const match = candidate.match(QUALITY_EXTRACT_REGEX);
  if (match?.[1]) {
    switch (match[1]) {
      case '1080':
        return { quality: '1080p', qualityScore: QUALITY_SCORE_MAP['1080p'] };
      case '720':
        return { quality: '720p', qualityScore: QUALITY_SCORE_MAP['720p'] };
      case '576':
        return { quality: '576p', qualityScore: QUALITY_SCORE_MAP['576p'] };
      case '480':
        return { quality: '480p', qualityScore: QUALITY_SCORE_MAP['480p'] };
      case '360':
        return { quality: '360p', qualityScore: QUALITY_SCORE_MAP['360p'] };
    }
  }
  return { quality: 'SD', qualityScore: QUALITY_SCORE_MAP.SD };
}

/**
 * Maps iptv-org category tags to Prism's primary horizontal genre swimlane.
 */
export function mapPrimaryGenre(categories: string[]): GenreId {
  for (const rawCat of categories) {
    const mapped = GENRE_CATEGORY_MAP[rawCat.toLowerCase()];
    if (mapped) return mapped;
  }
  return 'general';
}

function buildLanguageIndex(feeds: RawFeed[]): Map<string, Set<string>> {
  const index = new Map<string, Set<string>>();
  for (const feed of feeds) {
    if (!feed.channel || !feed.languages?.length) continue;
    let set = index.get(feed.channel);
    if (!set) {
      set = new Set<string>();
      index.set(feed.channel, set);
    }
    for (const lang of feed.languages) {
      if (lang) set.add(lang);
    }
  }
  return index;
}

function scoreLogoCandidate(logo: RawLogo): number {
  let score = 0;
  if (!logo.feed) score += 100;
  const maxDim = Math.max(logo.width ?? 0, logo.height ?? 0);
  if (maxDim > 0 && maxDim <= 512) score += 50;
  else if (maxDim > 800) score -= 25;
  if (logo.url.toLowerCase().endsWith('.png') || logo.url.toLowerCase().endsWith('.webp')) {
    score += 10;
  }
  return score;
}

function buildLogoIndex(logos: RawLogo[]): Map<string, string> {
  const index = new Map<string, { url: string; score: number }>();
  for (const logo of logos) {
    if (!logo.channel || !logo.url) continue;
    if (logo.in_use === false) continue;
    const score = scoreLogoCandidate(logo);
    const existing = index.get(logo.channel);
    if (!existing || score > existing.score) {
      index.set(logo.channel, { url: logo.url, score });
    }
  }
  const result = new Map<string, string>();
  for (const [channelId, entry] of index.entries()) {
    result.set(channelId, entry.url);
  }
  return result;
}

function isPlayableStreamUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://');
}

/**
 * Merges iptv-org metadata, pre-filters by language if requested, deduplicates
 * resolution variants into single channel cards, and sorts stream tiers descending.
 */
export function normalizeAndGroupChannels(
  input: NormalizationInput,
  options: NormalizationOptions = {}
): NormalizationResult {
  const langFilterSet =
    options.languageFilter && options.languageFilter.length > 0
      ? new Set(options.languageFilter)
      : null;

  const feedLanguages = buildLanguageIndex(input.feeds);
  const logoByChannel = buildLogoIndex(input.logos);
  const languageNameByCode = new Map<string, string>();
  for (const lang of input.languages) {
    languageNameByCode.set(lang.code, lang.name);
  }

  const blockedChannelIds = new Set<string>();
  if (input.blocklist) {
    for (const entry of input.blocklist) {
      if (entry.channel) blockedChannelIds.add(entry.channel);
    }
  }

  const channelById = new Map<string, RawChannel>();
  const channelIdByNormName = new Map<string, string>();

  for (const ch of input.channels) {
    if (ch.is_nsfw || ch.closed || blockedChannelIds.has(ch.id)) continue;
    channelById.set(ch.id, ch);
    const norm = normalizeChannelKey(ch.name);
    if (norm && !channelIdByNormName.has(norm)) {
      channelIdByNormName.set(norm, ch.id);
    }
  }

  interface MutableGroup {
    id: string;
    name: string;
    logo?: string;
    country?: string;
    languages: Set<string>;
    categories: Set<string>;
    streamsByUrl: Map<string, StreamSource>;
  }

  const groups = new Map<string, MutableGroup>();

  for (const stream of input.streams) {
    if (!stream.url || !isPlayableStreamUrl(stream.url)) continue;

    let resolvedId = stream.channel ?? undefined;
    if (!resolvedId && stream.title) {
      resolvedId = channelIdByNormName.get(normalizeChannelKey(stream.title));
    }

    const rawChannel = resolvedId ? channelById.get(resolvedId) : undefined;
    // Skip streams tied to channels that were filtered out (e.g. NSFW, closed, or blocklisted)
    if (resolvedId && !rawChannel && stream.channel) continue;
    if (resolvedId && blockedChannelIds.has(resolvedId)) continue;

    const channelLangs = new Set<string>();
    if (rawChannel?.languages) {
      for (const l of rawChannel.languages) channelLangs.add(l);
    }
    if (resolvedId) {
      const feedLangs = feedLanguages.get(resolvedId);
      if (feedLangs) {
        for (const l of feedLangs) channelLangs.add(l);
      }
    }

    if (langFilterSet) {
      let matchesFilter = false;
      for (const l of channelLangs) {
        if (langFilterSet.has(l)) {
          matchesFilter = true;
          break;
        }
      }
      if (!matchesFilter) continue;
    }

    const cleanName = stripResolutionSuffix(
      rawChannel?.name || stream.title || resolvedId || 'Unknown Channel'
    );
    const groupKey = rawChannel?.id ?? `unlinked:${normalizeChannelKey(cleanName)}`;

    let group = groups.get(groupKey);
    if (!group) {
      group = {
        id: groupKey,
        name: cleanName,
        logo: rawChannel
          ? (logoByChannel.get(rawChannel.id) ?? rawChannel.logo ?? undefined)
          : undefined,
        country: rawChannel?.country,
        languages: new Set(channelLangs),
        categories: new Set(
          rawChannel?.categories?.length ? rawChannel.categories : ['general']
        ),
        streamsByUrl: new Map<string, StreamSource>(),
      };
      groups.set(groupKey, group);
    }

    if (!group.streamsByUrl.has(stream.url)) {
      const { quality, qualityScore } = parseQuality(stream.quality, stream.title);
      const labels = Array.isArray(stream.labels) ? stream.labels : undefined;
      const isGeoBlocked =
        labels?.some((label) => label.toLowerCase() === 'geo-blocked') ?? false;
      group.streamsByUrl.set(stream.url, {
        url: stream.url,
        quality,
        qualityScore,
        title: stream.title,
        httpReferrer: stream.referrer ?? undefined,
        userAgent: stream.user_agent ?? undefined,
        ...(labels?.length ? { labels } : {}),
        ...(isGeoBlocked ? { isGeoBlocked: true } : {}),
      });
    }
  }

  const languageCounts = new Map<string, number>();
  const groupedChannels: GroupedChannel[] = [];

  for (const group of groups.values()) {
    const streams = Array.from(group.streamsByUrl.values()).sort(
      (a, b) =>
        Number(Boolean(a.isGeoBlocked)) - Number(Boolean(b.isGeoBlocked)) ||
        b.qualityScore - a.qualityScore
    );
    const best = streams[0];
    if (!best) continue;

    const languages = Array.from(group.languages);
    for (const code of languages) {
      languageCounts.set(code, (languageCounts.get(code) ?? 0) + 1);
    }

    const categories = Array.from(group.categories);
    groupedChannels.push({
      id: group.id,
      name: group.name,
      logo: group.logo,
      country: group.country,
      languages,
      categories,
      primaryGenre: mapPrimaryGenre(categories),
      bestQuality: best.quality,
      bestQualityScore: best.qualityScore,
      streams,
    });
  }

  groupedChannels.sort((a, b) => {
    if (b.bestQualityScore !== a.bestQualityScore) {
      return b.bestQualityScore - a.bestQualityScore;
    }
    return a.name.localeCompare(b.name);
  });

  const availableLanguages: LanguageSummary[] = Array.from(
    languageCounts.entries()
  )
    .map(([code, channelCount]) => ({
      code,
      name: languageNameByCode.get(code) ?? code.toUpperCase(),
      channelCount,
    }))
    .sort((a, b) => b.channelCount - a.channelCount || a.name.localeCompare(b.name));

  const categories: CategoryInfo[] = input.categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
  }));

  return {
    channels: groupedChannels,
    availableLanguages,
    categories,
  };
}
