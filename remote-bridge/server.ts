import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.REMOTE_BRIDGE_PORT ?? 3001);
const REMOTE_HTML_PATH = path.join(__dirname, 'remote.html');
const WGT_PATH = path.resolve(__dirname, '..', 'prism-tv-tizen.wgt');
const SCREENSHOTS_DIR = path.resolve(__dirname, '..', 'screenshots');

type ClientRole = 'tv' | 'remote';

interface TrackedSocket extends WebSocket {
  role?: ClientRole;
}

const VALID_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Enter',
  'Escape',
  'MediaPlayPause',
  'ChannelUp',
  'ChannelDown',
]);

function getLocalLanAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.push(entry.address);
      }
    }
  }
  return addresses;
}

function getClientCounts(wss: WebSocketServer): { tv: number; remote: number } {
  let tv = 0;
  let remote = 0;
  for (const client of wss.clients as Set<TrackedSocket>) {
    if (client.readyState !== WebSocket.OPEN) continue;
    if (client.role === 'remote') remote += 1;
    else tv += 1;
  }
  return { tv, remote };
}

function broadcastStatus(wss: WebSocketServer): void {
  const counts = getClientCounts(wss);
  const payload = JSON.stringify({ type: 'status', ...counts });
  for (const client of wss.clients as Set<TrackedSocket>) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (reqUrl.pathname === '/' || reqUrl.pathname === '/remote') {
    fs.readFile(REMOTE_HTML_PATH, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Failed to load remote.html');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(html);
    });
    return;
  }

  if (reqUrl.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, ...getClientCounts(wss) }));
    return;
  }

  if (reqUrl.pathname === '/prism-tv-tizen.wgt') {
    fs.readFile(WGT_PATH, (err, buf) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('prism-tv-tizen.wgt not found. Run npm run pack:wgt first.');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment; filename="prism-tv-tizen.wgt"',
        'Content-Length': buf.length,
      });
      res.end(buf);
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found. Open /remote for the iPhone trackpad UI.');
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws: TrackedSocket, req) => {
  const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const roleParam = reqUrl.searchParams.get('role');
  ws.role = roleParam === 'remote' ? 'remote' : 'tv';

  broadcastStatus(wss);

  ws.on('message', (raw) => {
    let parsed: {
      type?: unknown;
      key?: unknown;
      dataUrl?: unknown;
      filename?: unknown;
      width?: unknown;
      height?: unknown;
      message?: unknown;
    };
    try {
      parsed = JSON.parse(raw.toString()) as typeof parsed;
    } catch {
      return;
    }

    if (
      parsed.type === 'key' &&
      typeof parsed.key === 'string' &&
      VALID_KEYS.has(parsed.key)
    ) {
      const relayPayload = JSON.stringify({
        type: 'key',
        key: parsed.key,
        ts: Date.now(),
      });
      for (const client of wss.clients as Set<TrackedSocket>) {
        if (client.readyState === WebSocket.OPEN && client.role === 'tv') {
          client.send(relayPayload);
        }
      }
      return;
    }

    if (parsed.type === 'screenshot') {
      let relayed = 0;
      const relayPayload = JSON.stringify({
        type: 'screenshot',
        ts: Date.now(),
      });
      for (const client of wss.clients as Set<TrackedSocket>) {
        if (client.readyState === WebSocket.OPEN && client.role === 'tv') {
          client.send(relayPayload);
          relayed += 1;
        }
      }
      console.log(`Relayed screenshot request to ${relayed} TV client(s)`);
      return;
    }

    if (parsed.type === 'screenshot_ack') {
      console.log('TV tab acknowledged screenshot request');
      return;
    }

    if (
      parsed.type === 'screenshot_result' &&
      typeof parsed.dataUrl === 'string' &&
      parsed.dataUrl.startsWith('data:image/png;base64,')
    ) {
      const rawName =
        typeof parsed.filename === 'string'
          ? parsed.filename
          : `prism-${Date.now()}-1920x1080.png`;
      const safeName = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '_');
      const base64Data = parsed.dataUrl.slice('data:image/png;base64,'.length);

      let savedPath: string | null = null;
      try {
        fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
        const dest = path.join(SCREENSHOTS_DIR, safeName);
        fs.writeFileSync(dest, Buffer.from(base64Data, 'base64'));
        savedPath = path.relative(path.resolve(__dirname, '..'), dest);
        console.log(`Saved screenshot: ${savedPath}`);
      } catch (err) {
        console.error('Failed to write screenshot to disk:', err);
      }

      const relayPayload = JSON.stringify({
        type: 'screenshot_result',
        dataUrl: parsed.dataUrl,
        filename: safeName,
        width: typeof parsed.width === 'number' ? parsed.width : 1920,
        height: typeof parsed.height === 'number' ? parsed.height : 1080,
        savedPath,
      });
      for (const client of wss.clients as Set<TrackedSocket>) {
        if (client.readyState === WebSocket.OPEN && client.role === 'remote') {
          client.send(relayPayload);
        }
      }
      return;
    }

    if (parsed.type === 'screenshot_error') {
      const relayPayload = JSON.stringify({
        type: 'screenshot_error',
        message:
          typeof parsed.message === 'string'
            ? parsed.message
            : 'Screenshot failed',
      });
      for (const client of wss.clients as Set<TrackedSocket>) {
        if (client.readyState === WebSocket.OPEN && client.role === 'remote') {
          client.send(relayPayload);
        }
      }
    }
  });

  ws.on('close', () => {
    broadcastStatus(wss);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const lanIps = getLocalLanAddresses();
  console.log(`\nPrism iPhone Remote Bridge listening on port ${PORT}`);
  console.log(`  Local:   http://localhost:${PORT}/remote`);
  for (const ip of lanIps) {
    console.log(`  iPhone:  http://${ip}:${PORT}/remote`);
  }
  console.log('');
});
