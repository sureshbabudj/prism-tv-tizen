import { describe, expect, it } from 'vitest';
import {
  mapPrimaryGenre,
  normalizeAndGroupChannels,
  parseQuality,
  stripResolutionSuffix,
} from './channelNormalizer';

describe('channelNormalizer', () => {
  it('strips trailing resolution and status suffixes', () => {
    expect(stripResolutionSuffix('Sun News (1080p)')).toBe('Sun News');
    expect(stripResolutionSuffix('Puthiya Thalaimurai (720p) (Not 24/7)')).toBe(
      'Puthiya Thalaimurai'
    );
    expect(stripResolutionSuffix('BBC News [HD]')).toBe('BBC News');
  });

  it('parses quality strings and title fallbacks into canonical scores', () => {
    expect(parseQuality('1080p')).toEqual({ quality: '1080p', qualityScore: 1080 });
    expect(parseQuality(null, 'Sun Music (720p)')).toEqual({
      quality: '720p',
      qualityScore: 720,
    });
    expect(parseQuality('480i')).toEqual({ quality: '480p', qualityScore: 480 });
    expect(parseQuality(null, 'Unknown Feed')).toEqual({
      quality: 'SD',
      qualityScore: 0,
    });
  });

  it('maps iptv-org categories to primary genres', () => {
    expect(mapPrimaryGenre(['business', 'news'])).toBe('news');
    expect(mapPrimaryGenre(['animation'])).toBe('kids');
    expect(mapPrimaryGenre(['religious'])).toBe('general');
  });

  it('merges duplicate streams, ranks by quality descending, and filters NSFW/closed', () => {
    const result = normalizeAndGroupChannels({
      channels: [
        {
          id: 'SunNews.in',
          name: 'Sun News',
          country: 'IN',
          categories: ['news'],
          is_nsfw: false,
        },
        {
          id: 'ClosedTV.in',
          name: 'Closed TV',
          country: 'IN',
          categories: ['general'],
          is_nsfw: false,
          closed: '2024-01-01',
        },
        {
          id: 'Adult.xx',
          name: 'Adult',
          country: 'US',
          categories: ['xxx'],
          is_nsfw: true,
        },
        {
          id: 'BBCNews.uk',
          name: 'BBC News',
          country: 'GB',
          categories: ['news'],
          is_nsfw: false,
        },
      ],
      feeds: [
        { channel: 'SunNews.in', id: 'HD', name: 'HD', languages: ['tam'] },
        { channel: 'BBCNews.uk', id: 'SD', name: 'SD', languages: ['eng'] },
      ],
      logos: [
        {
          channel: 'SunNews.in',
          feed: null,
          in_use: true,
          url: 'https://example.com/sun-news.png',
        },
      ],
      streams: [
        {
          channel: 'SunNews.in',
          title: 'Sun News (480p)',
          url: 'https://cdn.example.com/sun-480.m3u8',
          quality: '480p',
        },
        {
          channel: 'SunNews.in',
          title: 'Sun News (1080p)',
          url: 'https://cdn.example.com/sun-1080.m3u8',
          quality: '1080p',
        },
        // Duplicate URL should be deduplicated
        {
          channel: 'SunNews.in',
          title: 'Sun News (1080p)',
          url: 'https://cdn.example.com/sun-1080.m3u8',
          quality: '1080p',
        },
        // Unlinked stream matching Sun News by normalized name
        {
          channel: null,
          title: 'Sun News (720p)',
          url: 'https://cdn.example.com/sun-720.m3u8',
          quality: null,
        },
        {
          channel: 'ClosedTV.in',
          url: 'https://cdn.example.com/closed.m3u8',
          quality: '720p',
        },
        {
          channel: 'Adult.xx',
          url: 'https://cdn.example.com/nsfw.m3u8',
          quality: '1080p',
        },
        {
          channel: 'BBCNews.uk',
          url: 'https://cdn.example.com/bbc.m3u8',
          quality: '720p',
        },
      ],
      categories: [{ id: 'news', name: 'News' }],
      languages: [
        { code: 'tam', name: 'Tamil' },
        { code: 'eng', name: 'English' },
      ],
    });

    expect(result.channels).toHaveLength(2);

    const sun = result.channels.find((c) => c.id === 'SunNews.in');
    expect(sun).toBeDefined();
    expect(sun?.bestQuality).toBe('1080p');
    expect(sun?.logo).toBe('https://example.com/sun-news.png');
    expect(sun?.languages).toEqual(['tam']);
    expect(sun?.streams.map((s) => s.qualityScore)).toEqual([1080, 720, 480]);

    expect(result.availableLanguages).toEqual([
      { code: 'eng', name: 'English', channelCount: 1 },
      { code: 'tam', name: 'Tamil', channelCount: 1 },
    ]);
  });

  it('pre-filters by languageFilter when provided', () => {
    const result = normalizeAndGroupChannels(
      {
        channels: [
          {
            id: 'Tam.in',
            name: 'Tamil One',
            country: 'IN',
            categories: ['music'],
            is_nsfw: false,
          },
          {
            id: 'Fra.fr',
            name: 'France Info',
            country: 'FR',
            categories: ['news'],
            is_nsfw: false,
          },
        ],
        feeds: [
          { channel: 'Tam.in', id: 'SD', name: 'SD', languages: ['tam'] },
          { channel: 'Fra.fr', id: 'SD', name: 'SD', languages: ['fra'] },
        ],
        logos: [],
        streams: [
          { channel: 'Tam.in', url: 'https://a.com/1.m3u8', quality: '720p' },
          { channel: 'Fra.fr', url: 'https://b.com/2.m3u8', quality: '1080p' },
        ],
        categories: [],
        languages: [{ code: 'tam', name: 'Tamil' }],
      },
      { languageFilter: ['tam'] }
    );

    expect(result.channels.map((c) => c.id)).toEqual(['Tam.in']);
  });

  it('excludes blocklisted channels and deprioritizes Geo-blocked streams', () => {
    const result = normalizeAndGroupChannels({
      channels: [
        {
          id: 'Blocked.dmca',
          name: 'Blocked DMCA',
          country: 'US',
          categories: ['sports'],
          is_nsfw: false,
        },
        {
          id: 'Mix.in',
          name: 'Mixed Channel',
          country: 'IN',
          categories: ['news'],
          is_nsfw: false,
        },
      ],
      feeds: [{ channel: 'Mix.in', id: 'HD', name: 'HD', languages: ['tam'] }],
      logos: [],
      blocklist: [{ channel: 'Blocked.dmca', reason: 'dmca' }],
      streams: [
        {
          channel: 'Blocked.dmca',
          url: 'https://blocked.example.com/live.m3u8',
          quality: '1080p',
        },
        {
          channel: 'Mix.in',
          url: 'https://geo.example.com/1080.m3u8',
          quality: '1080p',
          labels: ['Geo-blocked'],
        },
        {
          channel: 'Mix.in',
          url: 'https://open.example.com/720.m3u8',
          quality: '720p',
          labels: [],
        },
      ],
      categories: [],
      languages: [{ code: 'tam', name: 'Tamil' }],
    });

    expect(result.channels.map((c) => c.id)).toEqual(['Mix.in']);
    expect(result.channels[0]?.streams.map((s) => s.url)).toEqual([
      'https://open.example.com/720.m3u8',
      'https://geo.example.com/1080.m3u8',
    ]);
    expect(result.channels[0]?.streams[1]?.isGeoBlocked).toBe(true);
  });
});
