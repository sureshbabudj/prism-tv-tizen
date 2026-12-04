# How to Use Prism TV

Prism delivers an Apple tvOS-inspired `1920x1080` living-room IPTV experience controlled seamlessly with your Samsung TV remote, keyboard, or the optional iPhone WebSocket remote bridge.

---

## 1. Navigation & Remote Controls

| Action | Samsung Remote | Keyboard (Dev) | iPhone Bridge |
| :--- | :--- | :--- | :--- |
| Move focus | D-Pad (`Up`/`Down`/`Left`/`Right`) | Arrow keys | Swipe trackpad / D-pad |
| Play channel / Open menu | `Enter` / `OK` | `Enter` | Tap trackpad / `OK` |
| Back / Exit player or modal | `Return` | `Escape` | `Back` button |
| Channel up / down (in player) | `Channel Up` / `Channel Down` | — | `CH+` / `CH-` |
| Play / Pause | `Play/Pause` | — | `Play/Pause` |

---

## 2. Top Navigation Bar

Moving `Left` / `Right` across the top pill automatically updates the screen without needing an extra click:

- **Home:** Curated genre swimlanes (*News*, *Music*, *Entertainment*, *Movies*, *Sports*, *Kids*, *Documentary*, *General*) filtered to your preferred languages (default: Tamil + English).
- **Tamil:** All Tamil (`tam`) channels grouped by genre.
- **English:** All English (`eng`) channels grouped by genre.
- **Other Languages:** Previews non-Tamil/non-English channels on focus; press **`Enter`** on this tab to open the searchable **Other Languages** picker (supports D-pad on-screen letters + pagination across all world languages).
- **Favorites:** Your pinned channels for instant one-click playback.
- **Search:** Instant live filtering across channel names, genres, and country codes. Press **`Enter`** or **`Down`** to jump into the D-pad keyboard.
- **Settings (Gear Icon):** Press **`Enter`** to configure language presets, blocklist/unplayable filters, remote bridge pairing, and cache management.

---

## 3. Video Player & On-Screen Display (OSD)

Selecting any channel opens full-screen playback (hardware-accelerated `webapis.avplay` on Samsung TVs; `hls.js` in desktop browsers/simulators):

- **Highest-Quality Start (`<= 1080p`):** Prism merges duplicate channel entries across resolutions and starts with the highest playable feed (`1080p`, falling back cleanly through `720p`, `576p`, `480p`, `360p`, `SD`).
- **Automatic Stream Failover:** If a feed times out (`12s`) or fails to decode, Prism automatically steps down to the next available feed without exiting playback.
- **Player Controls & Quick Channel Surf:** Press `Up`, `Down`, or `Enter` during playback to reveal the bottom OSD dock:
  - **Play / Pause**, **★ Favorite / ☆ Favorite**, **Retry** (when feeds fail), and **Back**.
  - **Quality Selector:** Pick `Auto` or force a specific feed tier.
  - **Quick Channel Surf:** Browse nearby channels in the current list and switch live without leaving the player.

---

## 4. Hiding Blocked & Unplayable Channels

Open **Settings** (gear icon) to manage channel filtering:

- **Hide Geo-Blocked & DMCA Channels** *(ON by default)*: Excludes channels in `iptv-org/api/blocklist.json` (`nsfw`/`dmca`) and hides `Geo-blocked`-only streams while preferring open feeds first when a channel offers both.
- **Auto-Hide Unplayable Channels** *(ON by default)*: Because `iptv-org` does not track live stream uptime per channel ID, Prism automatically tracks channels whose streams all fail playback and hides them from your guide.
  - If **Retry** later succeeds, the channel is automatically restored.
  - You can restore all hidden channels anytime in **Settings -> Restore (`N`)**.
- **iptv-org Catalog Cache:** Catalog snapshots are cached locally in IndexedDB with a **12-hour TTL** for instant startup (`< 100ms`). Click **Refresh Now** to pull fresh playlists immediately or **Clear Cache** to rebuild from scratch.

---

## 5. iPhone Remote & Screenshot Bridge (Optional)

You can pair an iPhone or Android browser with both the desktop dev server and the app installed on your Samsung TV:

1. Start the bridge on your computer:
   ```bash
   npm run remote-bridge
   ```
2. On the **TV Settings** screen, toggle **iPhone Remote & Screenshot Bridge** to **ON** (pre-filled with your computer's local LAN IP on `:3001`).
3. On your phone, open **`http://<your-computer-ip>:3001/remote`**.
4. Use the touch trackpad for wireless D-pad navigation, or tap **Screenshot** to capture a `1920x1080` PNG of the Prism UI directly to your phone and `screenshots/` on your computer. *(Note: On physical consumer Samsung TVs, hardware `AVPlay` video frames sit in a protected OS video plane below WebKit, so screenshots capture the Prism UI layer.)*
