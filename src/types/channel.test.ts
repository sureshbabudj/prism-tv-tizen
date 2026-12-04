import { describe, expect, it } from 'vitest';
import { QUALITY_SCORE_MAP, type GroupedChannel } from './channel';

describe('channel domain models', () => {
  it('orders numeric quality scores strictly from 1080p down to SD', () => {
    expect(QUALITY_SCORE_MAP['1080p']).toBe(1080);
    expect(QUALITY_SCORE_MAP['720p']).toBe(720);
    expect(QUALITY_SCORE_MAP['576p']).toBe(576);
    expect(QUALITY_SCORE_MAP['480p']).toBe(480);
    expect(QUALITY_SCORE_MAP['360p']).toBe(360);
    expect(QUALITY_SCORE_MAP.SD).toBe(0);
    expect(QUALITY_SCORE_MAP['1080p']).toBeGreaterThan(QUALITY_SCORE_MAP['720p']);
  });

  it('supports typed GroupedChannel objects with ranked StreamSource entries', () => {
    const sample: GroupedChannel = {
      id: 'SunNews.in',
      name: 'Sun News',
      languages: ['tam'],
      categories: ['news'],
      primaryGenre: 'news',
      bestQuality: '1080p',
      bestQualityScore: 1080,
      streams: [
        { url: 'https://example.com/1080.m3u8', quality: '1080p', qualityScore: 1080 },
        { url: 'https://example.com/720.m3u8', quality: '720p', qualityScore: 720 },
      ],
    };

    expect(sample.streams[0]?.qualityScore).toBe(1080);
    expect(sample.languages).toContain('tam');
  });
});
