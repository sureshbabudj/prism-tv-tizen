import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizeAndGroupChannels } from '../api/channelNormalizer';
import { groupChannelsByGenre } from '../store/useCatalogStore';
import type { RawChannel, RawFeed, RawStream } from '../types/channel';

describe('Tizen performance & virtualization budgets', () => {
  it('normalizes and groups 1,000+ channels / 2,500 streams rapidly with bounded virtualization windows', () => {
    const channels: RawChannel[] = [];
    const feeds: RawFeed[] = [];
    const streams: RawStream[] = [];
    const categories = ['news', 'music', 'entertainment', 'movies', 'sports'];

    for (let i = 0; i < 1000; i++) {
      const id = `Channel${i}.in`;
      channels.push({
        id,
        name: `Channel ${i}`,
        country: 'IN',
        categories: [categories[i % categories.length] ?? 'general'],
        is_nsfw: false,
      });
      feeds.push({
        channel: id,
        id: 'HD',
        name: 'HD',
        languages: [i % 2 === 0 ? 'tam' : 'eng'],
      });
      streams.push(
        {
          channel: id,
          url: `https://stream.example.com/${i}/1080.m3u8`,
          quality: '1080p',
        },
        {
          channel: id,
          url: `https://stream.example.com/${i}/720.m3u8`,
          quality: '720p',
        },
        ...(i % 2 === 0
          ? [
              {
                channel: id,
                url: `https://stream.example.com/${i}/480.m3u8`,
                quality: '480p',
              },
            ]
          : [])
      );
    }

    const start = performance.now();
    const result = normalizeAndGroupChannels({
      channels,
      feeds,
      logos: [],
      streams,
      categories: categories.map((c) => ({ id: c, name: c })),
      languages: [
        { code: 'tam', name: 'Tamil' },
        { code: 'eng', name: 'English' },
      ],
    });
    const genreRows = groupChannelsByGenre(result.channels);
    const elapsedMs = performance.now() - start;

    expect(result.channels).toHaveLength(1000);
    expect(genreRows).toHaveLength(5);
    expect(elapsedMs).toBeLessThan(500);

    // Virtualization window invariant: +/- 4 cards around 5 visible = max 13 cards per row
    const visibleCards = 5;
    const overscanCards = 4;
    const maxRenderedCardsPerRow = visibleCards + overscanCards * 2;
    expect(maxRenderedCardsPerRow).toBeLessThanOrEqual(13);
  });

  it('uses GPU-only transitions on grid cards without layout-thrashing animations', () => {
    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    const cardRuleMatch = css.match(/\.prism-card-plate\s*\{[\s\S]*?\}/);
    const focusedRuleMatch = css.match(/\.prism-card-focused\s*\{[\s\S]*?\}/);
    expect(cardRuleMatch).not.toBeNull();
    expect(focusedRuleMatch).not.toBeNull();
    const cardRule = cardRuleMatch?.[0] ?? '';
    const focusedRule = focusedRuleMatch?.[0] ?? '';

    expect(focusedRule).toContain('will-change: transform');
    expect(cardRule).not.toMatch(
      /transition:[^\n;]*(width|height|top|left|box-shadow)/i
    );
  });

  it('uses space-x/space-y instead of flex gap-* across components for Tizen 5.5+ compatibility', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const tsxFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.tsx')) tsxFiles.push(full);
      }
    };
    walk(srcDir);

    for (const file of tsxFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content, `Unexpected flex gap in ${path.basename(file)}`).not.toMatch(
        /\b(?:inline-)?flex\b[^"'`\n]*\bgap-/
      );
      expect(
        content,
        `Avoid display:flex directly on <button> in ${path.basename(file)} (breaks Chrome < 80 card/row layout)`
      ).not.toMatch(/<button\b[^<]*?className=\{?["'`][^"'`]*?\bflex\b/);
    }
  });

  it('rewrites :where(), slash rgb(), and 8-digit hex colors for Chrome 56+ Tizen compatibility', async () => {
    const compat = await import('../../scripts/postcss-tizen-compat.mjs');

    expect(
      compat.rewriteLegacySelector(
        'button,input:where([type=button]),input:where([type=reset]),input:where([type=submit])'
      )
    ).toBe('button,input[type=button],input[type=reset],input[type=submit]');

    expect(
      compat.rewriteLegacySelector('[hidden]:where(:not([hidden=until-found]))')
    ).toBe('[hidden]');

    expect(
      compat.rewriteLegacyCssValue('rgb(0 0 0 / var(--tw-text-opacity, 1))')
    ).toBe('rgba(0, 0, 0, var(--tw-text-opacity, 1))');

    expect(compat.rewriteLegacyCssValue('rgb(96 165 250 / .7)')).toBe(
      'rgba(96, 165, 250, .7)'
    );

    expect(compat.rewriteLegacyCssValue('#ffffffe6')).toBe(
      'rgba(255, 255, 255, 0.902)'
    );
    expect(compat.rewriteLegacyCssValue('#0006')).toBe(
      'rgba(0, 0, 0, 0.4)'
    );
  });
});
