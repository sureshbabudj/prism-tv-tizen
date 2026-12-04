# Prism (`prism-tv-tizen`) — Architecture & Engineering Specification

**Project Name:** Prism  
**Repository:** `sureshbabudj/prism-tv-tizen`  
**Target Platform:** Samsung Tizen OS (Smart TVs & Smart Monitors, Tizen 5.0 / 5.5+) & Desktop Dev Simulator  
**Primary Language:** TypeScript (Strict Mode)  
**UI Paradigm:** Apple tvOS-Inspired `1920x1080` 10-Foot Spatial Interface

---

## 1. Context & Goals

Living abroad makes it difficult to combine regional channels (such as Tamil live TV) with international English and global broadcasts inside a single living-room TV interface:

- Built-in FAST apps (e.g. Samsung TV Plus) are region-locked to local markets.
- Raw `iptv-org` `.m3u` playlists contain ungrouped duplicates across resolutions (`1080p`, `720p`, `480p`), dead/DMCA-blocked links, and lack a D-pad-friendly TV layout.

**Prism** solves this with:
1. **Structured `iptv-org` Ingestion:** Fetches `channels.json`, `streams.json`, `feeds.json`, `logos.json`, `categories.json`, `languages.json`, and `blocklist.json`, stripping unused fields and normalizing inside a Web Worker.
2. **Quality Merging & Automatic Failover:** Deduplicates resolution tiers into unified channels ranked descending (`1080p` -> `SD`), deprioritizing `Geo-blocked` streams and automatically stepping down on playback failures.
3. **10-Foot tvOS Spatial Navigation:** High-contrast dark `1920x1080` stage (`60px` / `48px` safe zones), instant tab switching on focus, Quick Channel Surf dock, Favorites, Search, and Other Languages picker.
4. **Dual-Engine Playback (`PlayerAdapter`):** Automatically selects hardware-accelerated `webapis.avplay` (`AvPlayEngine`) on physical Samsung TVs and `hls.js` (`HlsWebEngine`) in desktop browsers and the `?tizenSim=1` simulator.

---

## 2. Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Language** | TypeScript (Strict) | Type-safe models, Tizen WebAPIs, and remote bridge messages |
| **UI Framework** | React 18 | Component-driven `1920x1080` TV UI |
| **Bundler** | Vite (`base: './'`, `format: 'iife'`) | Classic non-CORS script output compatible with Tizen `file://` `.wgt` loading |
| **Styling** | Tailwind CSS v3.4 + PostCSS Tizen Compat | Legacy-safe CSS transpilation for Chrome 56+ Tizen engines |
| **Spatial Navigation** | `@noriginmedia/norigin-spatial-navigation` | D-pad focus tree with key-repeat throttling (`95ms`) |
| **Video Playback** | `tizen-tv-webapis` (`AVPlay`) / `hls.js` | Native hardware `.m3u8` / `.ts` playback on TV + HLS fallback on web |
| **State & Persistence** | Zustand + IndexedDB / `localStorage` | 12-hour TTL catalog cache + persisted preferences & hidden failed channels |
| **Companion Bridge** | Node.js + `ws` (`remote-bridge/`) | Wireless phone trackpad remote, `.wgt` Wi-Fi download host, & UI screenshots |
| **Testing** | Vitest | Unit & regression tests for normalization, caching, failover, CSS compat, & budgets |

---

## 3. Tizen Compatibility & Low-RAM Optimizations

Consumer Samsung Smart TVs ship with older Chromium/WebKit versions (often Chrome 63–76) and constrained memory (~150–256 MB web process budget). Prism enforces strict engineering guardrails:

### 3.1 Legacy Tizen CSS Compatibility ([`scripts/postcss-tizen-compat.mjs`](../scripts/postcss-tizen-compat.mjs))
- **No `:where(...)` Preflight selectors:** Rewrites Tailwind Preflight selectors (`input:where([type=button])`, `[hidden]:where(...)`, `abbr:where([title])`) so Chrome `< 88` does not discard button resets.
- **Explicit `<button>` & Flex Separation:** Complex multi-column/flex cards use `div[role="button"]` to avoid Chromium `< 80` `<button>` anonymous flex-wrapper layout collapse; `src/index.css` explicitly resets `-webkit-appearance: none; background-color: transparent`.
- **Comma-Separated `rgba()` / `hsla()` & `grid-gap`:** Converts CSS Color 4 slash `rgb(R G B / A)` and 4/8-digit alpha hex into standard `rgba(R, G, B, A)` (with Vite `cssTarget: 'chrome56'`), emits `grid-gap` alongside `gap`, and uses `space-x-*` / `space-y-*` instead of flex `gap-*`.
- **Automated Bundle Verification:** `npm run verify:tizen` fails if any incompatible CSS syntax, `oklab`/`oklch`, `type="module"`, or `crossorigin` appears in `dist/`.

### 3.2 Memory, Compositor & D-Pad Latency Budgets
- **Tight Viewport Virtualization:** Renders `VISIBLE_ROWS = 2` (`OVERSCAN_ROWS = 1`) and `VISIBLE_CARDS = 5` (`OVERSCAN_CARDS = 1`), keeping active card DOM nodes around ~18–24 cards instead of 50+.
- **Zero Oversized Compositor Layers & Software Blurs:** Carousel tracks stay within viewport width (`w-full`) rather than `channels.length * 348px`, `will-change: transform` is restricted strictly to `.prism-card-focused`, idle `animate-pulse` keyframes are eliminated, and `.prism-glass-bar` avoids `backdrop-filter: blur()`.
- **Bounded Channel Logo Memory:** `buildLogoIndex()` favors `<= 512px` logos and `ChannelCard` automatically downscales CORS-readable `> 300k px` logos into compact `<= 240x88` thumbnails, cutting decoded RGBA logo memory by ~85%.
- **Zero-App-Re-Render Focus Isolation:** `EditorialSpotlight` subscribes directly to `focusedChannel` in Zustand while `ChannelCard` and `TopNav` stabilize `useFocusable` handlers via refs and `React.memo`.
- **Zero-Reflow Playback Transitions & Deferred `AVPlay` Teardown:** Hiding the browse grid with `invisible pointer-events-none opacity-0` preserves layout across playback, while `AvPlayEngine.destroy({ deferTeardown: true })` paints the returning browse screen before invoking native `avplay.stop()` / `avplay.close()`.

---

## 4. Repository Structure

```text
prism-tv-tizen/
├── docs/
│   ├── INSTALLATION.md          # Local dev, simulator, Apps2Samsung & Tizen CLI deploy
│   ├── USAGE.md                 # Controls, tabs, OSD, filters & iPhone remote bridge
│   └── prism-tv-tizen-spec.md   # Architecture & Tizen performance specification
├── public/
│   ├── config.xml               # Tizen 5.5+ manifest, privileges & 1920x1080 settings
│   ├── icon.png                 # 117x117 launcher icon generated from logo.svg
│   └── logo.svg                 # Prism brand mark (shared in-app & README)
├── remote-bridge/
│   ├── server.ts                # Node.js HTTP/WS bridge (:3001) serving /remote & .wgt
│   └── remote.html              # Mobile touch remote & screenshot receiver UI
├── scripts/
│   ├── package-wgt.mjs          # Builds, verifies & packages prism-tv-tizen.wgt
│   ├── postcss-tizen-compat.mjs # Legacy Chrome 56+ PostCSS rewrite plugin
│   └── verify-tizen-bundle.mjs  # Post-build Tizen compliance & CSS guardrails
├── src/
│   ├── api/                     # catalogCache, channelNormalizer, iptvOrgService
│   ├── components/              # TopNav, EditorialSpotlight, GenreRow, ChannelCard, modals, PlayerOverlay
│   ├── hooks/                   # useTizenKeys, useDevRemote
│   ├── player/                  # PlayerAdapter, AvPlayEngine, HlsWebEngine, tizenSimulatorMock
│   ├── store/                   # useCatalogStore (Zustand + persisted preferences)
│   ├── types/                   # Canonical Channel, Stream, & Raw iptv-org models
│   ├── utils/                   # captureScreenshot DOM/video 1080p capture
│   ├── workers/                 # catalogWorker background JSON normalization
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── LICENSE                      # MIT License
└── README.md
```
