import os from 'node:os';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function getDefaultLanIp(): string {
  for (const entries of Object.values(os.networkInterfaces())) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        return entry.address;
      }
    }
  }
  return '';
}

/**
 * Samsung Tizen TVs serve `.wgt` packages over `file://` (Origin: null), where
 * `<script type="module">` and `crossorigin` attributes fail CORS checks.
 * Rewrites built HTML tags to classic non-CORS `<script defer>` and `<link>`.
 */
function tizenClassicHtmlPlugin(): Plugin {
  return {
    name: 'tizen-classic-html',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace(
          /<script\s+type="module"\s+crossorigin\s+src="([^"]+)"\s*><\/script>/g,
          '<script defer src="$1"></script>'
        )
        .replace(
          /<link\s+rel="stylesheet"\s+crossorigin\s+href="([^"]+)"\s*>/g,
          '<link rel="stylesheet" href="$1">'
        );
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __PRISM_MAC_BRIDGE_HOST__: JSON.stringify(getDefaultLanIp()),
  },
  plugins: [react(), tizenClassicHtmlPlugin()],
  server: {
    port: 5173,
    strictPort: true,
  },
  worker: {
    format: 'iife',
  },
  build: {
    outDir: 'dist',
    target: 'chrome63',
    cssTarget: 'chrome56',
    sourcemap: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
      },
    },
  },
});
