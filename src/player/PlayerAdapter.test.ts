import { describe, expect, it } from 'vitest';
import {
  getNextFailoverIndex,
  selectPreferredStreamIndex,
} from './PlayerAdapter';
import type { StreamSource } from '../types/channel';

const SAMPLE_STREAMS: StreamSource[] = [
  { url: 'https://cdn.example.com/1080.m3u8', quality: '1080p', qualityScore: 1080 },
  { url: 'https://cdn.example.com/720.m3u8', quality: '720p', qualityScore: 720 },
  { url: 'https://cdn.example.com/480.m3u8', quality: '480p', qualityScore: 480 },
];

describe('PlayerAdapter stream selection and failover', () => {
  it('picks 1080p first or highest available below 1080p', () => {
    expect(selectPreferredStreamIndex(SAMPLE_STREAMS)).toBe(0);

    const sub1080: StreamSource[] = [
      { url: 'https://cdn.example.com/720.m3u8', quality: '720p', qualityScore: 720 },
      { url: 'https://cdn.example.com/480.m3u8', quality: '480p', qualityScore: 480 },
    ];
    expect(selectPreferredStreamIndex(sub1080)).toBe(0);
  });

  it('steps down quality tiers on failover and returns null once exhausted', () => {
    const failed = new Set<number>([0]);
    const next1 = getNextFailoverIndex(SAMPLE_STREAMS, 0, failed);
    expect(next1).toBe(1);

    failed.add(1);
    const next2 = getNextFailoverIndex(SAMPLE_STREAMS, 1, failed);
    expect(next2).toBe(2);

    failed.add(2);
    const exhausted = getNextFailoverIndex(SAMPLE_STREAMS, 2, failed);
    expect(exhausted).toBeNull();
  });
});
