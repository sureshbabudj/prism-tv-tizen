# Installation & TV Deployment Guide

This guide covers setting up **Prism (`prism-tv-tizen`)** locally, packaging the Tizen `.wgt` bundle, and installing it on a physical Samsung Smart TV (Tizen OS 5.0 / 5.5+).

---

## Prerequisites

- **Node.js 20+** and **npm**
- **`zip`** CLI (pre-installed on macOS and most Linux distributions) for unsigned `.wgt` packaging
- *(Optional, for direct CLI deployment)* **Tizen Studio CLI** (`tizen`, `sdb`) or the **VS Code TizenTV Extension** (`tizensdk.tizentv`)
- *(Optional, for wireless Android-based TV installation)* **Apps2Samsung** on an Android device on the same Wi-Fi network as your Samsung TV

---

## 1. Local Setup & Development Mode

1. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/sureshbabudj/prism-tv-tizen.git
   cd prism-tv-tizen
   npm install
   ```

2. Start the Vite development server (`http://localhost:5173`):
   ```bash
   npm run dev
   ```
   The app automatically scales its `1920x1080` 10-foot canvas to fit your desktop window.

3. *(Optional)* Start the local **iPhone / Mobile WebSocket Remote & Screenshot Bridge** on port `3001`:
   ```bash
   npm run remote-bridge
   ```
   Open `http://<your-mac-ip>:3001/remote` in Safari/Chrome on your phone to control the TV UI wirelessly and save `1920x1080` UI screenshots.

---

## 2. Browser Tizen Simulator (`?tizenSim=1`)

Before deploying to a physical TV, verify the production bundle (`dist/`) locally with mocked Samsung Tizen APIs (`window.tizen.tvinputdevice` and `window.webapis.avplay`):

```bash
npm run sim:tizen
```

Then open **`http://localhost:4173/?tizenSim=1`** in your browser. Look for `[TizenSim]` console traces confirming hardware key registration and `AVPlay` lifecycle transitions (`open -> setDisplayRect -> prepareAsync -> play -> stop -> close`).

You can also validate bundle integrity directly:
```bash
npm run build
npm run verify:tizen
```
`verify:tizen` verifies:
- `dist/index.html` uses relative `./assets/...` paths, omits `type="module"` / `crossorigin` (blocked under Tizen `file://`), and retains `$WEBAPIS/webapis/webapis.js`
- Built CSS contains no unsupported modern syntax for older Tizen Chromium engines (no `oklab`/`oklch`, `:where()`, CSS Color 4 slash `rgb()`/`hsl()`, or 4/8-digit alpha hex)
- `dist/config.xml` includes required `internet`, `tv.inputdevice`, and `mediacontroller` privileges plus `hwkey-event="enable"`
- `dist/icon.png` is a valid `117x117` PNG matching `public/logo.svg`

---

## 3. Enable Developer Mode on Samsung TV

1. Turn on your Samsung TV and open the **Apps** screen from the Smart Hub.
2. On the Samsung remote, press **`1` `2` `3` `4` `5`** in sequence to open the **Developer Mode** dialog.
3. Toggle **Developer Mode** to **ON**.
4. Enter the **Host PC IP** (your Android device's local Wi-Fi IP if using **Apps2Samsung**, or your Mac/PC's local Wi-Fi IP if deploying via Tizen CLI).
5. **Power off and restart the TV** (hold the power button or unplug briefly) so Developer Mode activates.

---

## 4. Install on Samsung TV — Option A: Android (`Apps2Samsung`)

Recommended if you do not have Tizen Studio installed on your computer.

1. Build and pack the unsigned `.wgt` archive:
   ```bash
   npm run pack:wgt
   ```
   This outputs **`prism-tv-tizen.wgt`** (`~297 KB`) in the project root.

2. Expose `prism-tv-tizen.wgt` over your local Wi-Fi by running:
   ```bash
   npm run remote-bridge
   ```
   On your Android device (connected to the same Wi-Fi), download the package from:
   ```text
   http://<your-mac-ip>:3001/prism-tv-tizen.wgt
   ```

3. Open **Apps2Samsung** on Android:
   - Connect to your Samsung TV's IP address.
   - Select the downloaded `prism-tv-tizen.wgt` file.
   - Sign in with your Samsung Account when prompted so Apps2Samsung generates a DUID-bound distributor certificate and re-signs the `.wgt`.
   - Tap **Install** and launch **Prism** from your TV Apps row.

---

## 5. Install on Samsung TV — Option B: Tizen Studio / VS Code (`tizensdk.tizentv`)

1. Connect to your TV via Smart Development Bridge (`sdb`):
   ```bash
   sdb connect <YOUR_TV_IP>
   ```
2. Generate a free **Author** certificate and a **Samsung Distributor** certificate bound to your TV's DUID (using **Tizen Certificate Manager** or **VS Code -> `Tizen TV: Run Certificate Manager`**).
3. Build, sign, and deploy over Wi-Fi:
   ```bash
   TIZEN_CERT_PROFILE=<your-profile> npm run package:wgt
   TV_IP=<your-tv-ip> TIZEN_CERT_PROFILE=<your-profile> npm run deploy:tv
   ```

---

## Troubleshooting

- **TV rejects installation / certificate error:** Confirm Developer Mode (`12345`) is **ON**, the Host IP matches your deploying device, and the TV was rebooted after enabling Developer Mode.
- **Channel shows failed/blocked after initial catalog update:** Open **Settings** (gear icon in top bar) and click **Refresh Now** to pull the latest `iptv-org` blocklist and stream metadata, or toggle **Hide Geo-Blocked & DMCA Channels** as needed.
- **Testing & Typecheck before building:** Run `npm run typecheck` and `npm test` to verify all unit tests and Tizen bundle invariants pass.
