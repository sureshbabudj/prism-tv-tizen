<div align="center">
  <img src="public/logo.svg" alt="Prism TV Logo" width="112" height="112" />
  <h1>Prism (<code>prism-tv-tizen</code>)</h1>
  <p><strong>Apple tvOS-inspired spatial IPTV app for Samsung Tizen Smart TVs &amp; local desktop development.</strong></p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Platform-Samsung%20Tizen%20OS%205.0%2B-1428A0.svg" alt="Platform: Samsung Tizen OS" />
    <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6.svg" alt="TypeScript" />
    <img src="https://img.shields.io/badge/React-18-61DAFB.svg" alt="React 18" />
    <a href="https://github.com/sureshbabudj/prism-tv-tizen/issues"><img src="https://img.shields.io/github/issues/sureshbabudj/prism-tv-tizen.svg" alt="GitHub Issues" /></a>
  </p>
</div>

---

**Prism** aggregates public live TV metadata from [`iptv-org/api`](https://github.com/iptv-org/api), deduplicates multi-resolution streams (`1080p` down to `SD`), filters blocked/geo-restricted/dead feeds, and renders a fast `1920x1080` D-pad spatial interface engineered specifically for low-RAM Samsung Tizen TVs.

## Key Features

- **10-Foot tvOS Spatial UI:** Dark `1920x1080` canvas with safe-zone margins, crisp focus scaling, and instant top-menu tab switching across **Home**, **Tamil**, **English**, **Other Languages**, **Favorites**, and **Search**.
- **Smart Catalog Deduplication:** Merges quality variants into single channel cards in a Web Worker, ranks open streams ahead of geo-blocked streams, and caches snapshots in IndexedDB (12-hour TTL).
- **Blocked & Unplayable Channel Filtering:** Excludes `iptv-org` `blocklist.json` (`dmca`/`nsfw`) entries, lets you hide `Geo-blocked` feeds, and automatically hides channels whose streams all fail playback (with one-click restore in Settings).
- **Dual-Engine Video Player & Auto Failover:** Uses hardware-accelerated Samsung `webapis.avplay` on physical TVs and `hls.js` in desktop browsers / `?tizenSim=1`, stepping down automatically (`1080p` → `720p` → `480p`) on stream errors.
- **Tizen Low-RAM & Legacy Browser Hardening:** Custom PostCSS compatibility transform for Chrome 56+ Tizen engines, tight viewport virtualization, and automatic downscaling of oversized channel logos.
- **iPhone Remote & Screenshot Bridge:** Companion WebSocket server (`:3001`) lets you navigate with a phone trackpad, download `.wgt` packages over Wi-Fi, and capture `1920x1080` UI screenshots.

---

## Documentation

| Guide | Description |
| :--- | :--- |
| [**Installation & Deployment**](./docs/INSTALLATION.md) | Local dev setup, browser Tizen simulator (`?tizenSim=1`), Developer Mode (`12345`), **Android Apps2Samsung** wireless install, and **Tizen CLI / VS Code** deployment |
| [**How to Use Prism**](./docs/USAGE.md) | Remote controls, top-bar navigation, video OSD & Quick Channel Surf, Favorites, Search, hiding dead/blocked channels, and the iPhone Remote Bridge |
| [**Architecture & Spec**](./docs/prism-tv-tizen-spec.md) | System architecture, `PlayerAdapter` design, Chrome 56+ CSS compatibility pipeline, memory budgets, and repository layout |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run local dev server (http://localhost:5173)
npm run dev

# 3. Optional: start iPhone WebSocket remote & screenshot bridge (:3001)
npm run remote-bridge

# 4. Run typecheck, unit tests, and Tizen bundle verification
npm run typecheck
npm test
npm run build && npm run verify:tizen

# 5. Package prism-tv-tizen.wgt for Apps2Samsung / TV installation
npm run pack:wgt
```

See [**`docs/INSTALLATION.md`**](./docs/INSTALLATION.md) for complete TV setup instructions and [**`docs/USAGE.md`**](./docs/USAGE.md) for daily usage.

---

## Support & Issues

- **Bug Reports & Feature Requests:** [Open an Issue on GitHub](https://github.com/sureshbabudj/prism-tv-tizen/issues)
  - When reporting a TV rendering or playback bug, please include your **Samsung TV model / Tizen OS version**, **channel name**, and any **console/screenshot** details.
- **Questions & Support:** Browse existing tickets or start a thread in [GitHub Issues](https://github.com/sureshbabudj/prism-tv-tizen/issues).
- **Pull Requests:** Contributions for Tizen compatibility, stream health heuristics, and accessibility are welcome.

---

## License

Released under the [**MIT License**](./LICENSE).  
Copyright © 2026 [sureshbabudj](https://github.com/sureshbabudj).

> **Disclaimer:** Prism does not host or redistribute media streams; it indexes publicly listed open-source metadata from `iptv-org`. Stream availability and regional licensing remain the responsibility of the underlying broadcasters.
