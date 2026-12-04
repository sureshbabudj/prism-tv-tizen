import { describe, expect, it } from 'vitest';
import { filterOtherLanguages } from './OtherLanguagesModal';
import type { LanguageSummary } from '../types/channel';

const SAMPLE_LANGUAGES: LanguageSummary[] = [
  { code: 'tam', name: 'Tamil', channelCount: 108 },
  { code: 'eng', name: 'English', channelCount: 2534 },
  { code: 'deu', name: 'German', channelCount: 321 },
  { code: 'hin', name: 'Hindi', channelCount: 329 },
  { code: 'mal', name: 'Malayalam', channelCount: 84 },
];

describe('OtherLanguagesModal language search', () => {
  it('excludes tam and eng and filters by language name or ISO code', () => {
    expect(
      filterOtherLanguages(SAMPLE_LANGUAGES, '').map((l) => l.code)
    ).toEqual(['deu', 'hin', 'mal']);

    expect(
      filterOtherLanguages(SAMPLE_LANGUAGES, 'ger').map((l) => l.code)
    ).toEqual(['deu']);

    expect(
      filterOtherLanguages(SAMPLE_LANGUAGES, 'HIN').map((l) => l.code)
    ).toEqual(['hin']);

    expect(filterOtherLanguages(SAMPLE_LANGUAGES, 'tam')).toEqual([]);
  });
});
