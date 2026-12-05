import { beforeEach, describe, expect, it } from 'vitest';
import {
  filterChannelsForTab,
  groupChannelsByGenre,
  useCatalogStore,
} from './useCatalogStore';
import type { GroupedChannel } from '../types/channel';

const SAMPLE_CHANNELS: GroupedChannel[] = [
  {
    id: 'SunNews.in',
    name: 'Sun News',
    country: 'IN',
    languages: ['tam'],
    categories: ['news'],
    primaryGenre: 'news',
    bestQuality: '1080p',
    bestQualityScore: 1080,
    streams: [{ url: 'https://a.com/1.m3u8', quality: '1080p', qualityScore: 1080 }],
  },
  {
    id: 'BBC.uk',
    name: 'BBC News',
    country: 'GB',
    languages: ['eng'],
    categories: ['news'],
    primaryGenre: 'news',
    bestQuality: '720p',
    bestQualityScore: 720,
    streams: [{ url: 'https://b.com/1.m3u8', quality: '720p', qualityScore: 720 }],
  },
  {
    id: 'Arte.fr',
    name: 'ARTE',
    country: 'FR',
    languages: ['fra'],
    categories: ['documentary'],
    primaryGenre: 'documentary',
    bestQuality: '1080p',
    bestQualityScore: 1080,
    streams: [{ url: 'https://c.com/1.m3u8', quality: '1080p', qualityScore: 1080 }],
  },
];

describe('useCatalogStore & selectors', () => {
  beforeEach(() => {
    useCatalogStore.setState({
      favoriteIds: [],
      enabledLanguages: ['tam', 'eng'],
      selectedOtherLanguage: null,
      activeTab: 'home',
      searchQuery: '',
    });
  });

  it('toggles favorites cleanly', () => {
    useCatalogStore.getState().toggleFavorite('SunNews.in');
    expect(useCatalogStore.getState().favoriteIds).toEqual(['SunNews.in']);
    useCatalogStore.getState().toggleFavorite('SunNews.in');
    expect(useCatalogStore.getState().favoriteIds).toEqual([]);
  });

  it('filters channels for Home, Tamil, English, Other Languages, Favorites, and Search', () => {
    expect(
      filterChannelsForTab({
        channels: SAMPLE_CHANNELS,
        activeTab: 'home',
        favoriteIds: [],
        enabledLanguages: ['tam', 'eng'],
        selectedOtherLanguage: null,
        searchQuery: '',
      }).map((c) => c.id)
    ).toEqual(['SunNews.in', 'BBC.uk']);

    expect(
      filterChannelsForTab({
        channels: SAMPLE_CHANNELS,
        activeTab: 'tamil',
        favoriteIds: [],
        enabledLanguages: ['tam', 'eng'],
        selectedOtherLanguage: null,
        searchQuery: '',
      }).map((c) => c.id)
    ).toEqual(['SunNews.in']);

    expect(
      filterChannelsForTab({
        channels: SAMPLE_CHANNELS,
        activeTab: 'other-languages',
        favoriteIds: [],
        enabledLanguages: ['tam', 'eng'],
        selectedOtherLanguage: 'fra',
        searchQuery: '',
      }).map((c) => c.id)
    ).toEqual(['Arte.fr']);

    expect(
      filterChannelsForTab({
        channels: SAMPLE_CHANNELS,
        activeTab: 'favorites',
        favoriteIds: ['BBC.uk'],
        enabledLanguages: ['tam', 'eng'],
        selectedOtherLanguage: null,
        searchQuery: '',
      }).map((c) => c.id)
    ).toEqual(['BBC.uk']);

    expect(
      filterChannelsForTab({
        channels: SAMPLE_CHANNELS,
        activeTab: 'search',
        favoriteIds: [],
        enabledLanguages: ['tam', 'eng'],
        selectedOtherLanguage: null,
        searchQuery: 'arte',
      }).map((c) => c.id)
    ).toEqual(['Arte.fr']);
  });

  it('groups channels into ordered genre swimlanes', () => {
    const rows = groupChannelsByGenre(SAMPLE_CHANNELS);
    expect(rows.map((r) => r.id)).toEqual(['news', 'documentary']);
    expect(rows[0]?.channels).toHaveLength(2);
  });

  it('hides failed playback channels and Geo-blocked-only channels unless disabled', () => {
    const withGeo: GroupedChannel[] = [
      ...SAMPLE_CHANNELS,
      {
        id: 'GeoOnly.in',
        name: 'Geo Only',
        country: 'IN',
        languages: ['tam'],
        categories: ['news'],
        primaryGenre: 'news',
        bestQuality: '1080p',
        bestQualityScore: 1080,
        streams: [
          {
            url: 'https://geo.com/1.m3u8',
            quality: '1080p',
            qualityScore: 1080,
            isGeoBlocked: true,
          },
        ],
      },
    ];

    useCatalogStore.getState().markChannelFailed('SunNews.in');
    expect(useCatalogStore.getState().failedChannelIds).toEqual(['SunNews.in']);

    expect(
      filterChannelsForTab({
        channels: withGeo,
        activeTab: 'tamil',
        favoriteIds: [],
        enabledLanguages: ['tam', 'eng'],
        selectedOtherLanguage: null,
        searchQuery: '',
        hideGeoBlocked: true,
        hideFailedChannels: true,
        failedChannelIds: useCatalogStore.getState().failedChannelIds,
      }).map((c) => c.id)
    ).toEqual([]);

    expect(
      filterChannelsForTab({
        channels: withGeo,
        activeTab: 'tamil',
        favoriteIds: [],
        enabledLanguages: ['tam', 'eng'],
        selectedOtherLanguage: null,
        searchQuery: '',
        hideGeoBlocked: false,
        hideFailedChannels: false,
        failedChannelIds: useCatalogStore.getState().failedChannelIds,
      }).map((c) => c.id)
    ).toEqual(['SunNews.in', 'GeoOnly.in']);

    useCatalogStore.getState().resetFailedChannels();
    expect(useCatalogStore.getState().failedChannelIds).toEqual([]);
  });

  it('tracks lastWatchedChannelId and resumeLastChannelOnLaunch preference', () => {
    expect(useCatalogStore.getState().resumeLastChannelOnLaunch).toBe(true);
    useCatalogStore.getState().setLastWatchedChannelId('SunNews.in');
    expect(useCatalogStore.getState().lastWatchedChannelId).toBe('SunNews.in');

    useCatalogStore.getState().setResumeLastChannelOnLaunch(false);
    expect(useCatalogStore.getState().resumeLastChannelOnLaunch).toBe(false);
    useCatalogStore.getState().setResumeLastChannelOnLaunch(true);
  });
});
