import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');

function assert(condition, message) {
  if (!condition) {
    console.error(`✖ Tizen bundle check failed: ${message}`);
    process.exit(1);
  }
}

assert(fs.existsSync(distDir), 'dist/ directory does not exist. Run npm run build first.');

// 1. Validate dist/index.html
const indexPath = path.join(distDir, 'index.html');
assert(fs.existsSync(indexPath), 'dist/index.html missing');
const indexHtml = fs.readFileSync(indexPath, 'utf8');
assert(
  indexHtml.includes('$WEBAPIS/webapis/webapis.js'),
  'dist/index.html missing $WEBAPIS/webapis/webapis.js script'
);
assert(
  indexHtml.includes('./assets/'),
  'dist/index.html must reference relative ./assets/ paths (vite base: "./")'
);
assert(
  !/(src|href)="\/assets\//.test(indexHtml),
  'dist/index.html contains absolute /assets/ paths which break inside .wgt'
);
assert(
  !/type="module"/.test(indexHtml),
  'dist/index.html must not use type="module" (blocked by file:// CORS on Tizen TVs)'
);
assert(
  !/crossorigin/.test(indexHtml),
  'dist/index.html must not use crossorigin attribute (blocked by file:// CORS on Tizen TVs)'
);

// Check built JS/CSS assets do not contain modern CSS unsupported on older Tizen TVs
const assetsDir = path.join(distDir, 'assets');
if (fs.existsSync(assetsDir)) {
  for (const file of fs.readdirSync(assetsDir)) {
    if (file.endsWith('.css') || file.endsWith('.js')) {
      const assetText = fs.readFileSync(path.join(assetsDir, file), 'utf8');
      let cssText = assetText;
      if (file.endsWith('.js')) {
        const cssMarker = assetText.indexOf('hn.textContent=`');
        const viteMarker = assetText.indexOf('/*$vite$:1*/');
        if (cssMarker !== -1 && viteMarker > cssMarker) {
          cssText = assetText.slice(cssMarker, viteMarker);
        } else {
          // Fallback: check inline style assignment substring if present
          const match = assetText.match(/\.textContent=`([\s\S]*?)`(?:,|;)/);
          cssText = match ? match[1] : '';
        }
      }

      assert(
        !/\bokl(?:ab|ch)\(/i.test(assetText),
        `dist/assets/${file} contains oklab/oklch color functions unsupported on older Tizen TVs`
      );
      if (cssText) {
        assert(
          !/:where\(/i.test(cssText),
          `dist/assets/${file} CSS contains :where() selector unsupported on Chrome < 88`
        );
        assert(
          !/\b(?:rgb|hsl)\([^;{}]*\/[^;{}]*\)/i.test(cssText),
          `dist/assets/${file} CSS contains CSS Color 4 slash rgb()/hsl() syntax unsupported on Chrome < 65`
        );
        assert(
          !/(?:^|[\s,:])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{4})(?![0-9a-fA-F_-])/.test(cssText),
          `dist/assets/${file} CSS contains 4/8-digit alpha hex colors unsupported on Chrome < 62`
        );
      }
    }
  }
}

// 2. Validate dist/config.xml
const configPath = path.join(distDir, 'config.xml');
assert(fs.existsSync(configPath), 'dist/config.xml missing');
const configXml = fs.readFileSync(configPath, 'utf8');
const requiredXmlFragments = [
  '<content src="index.html"/>',
  '<icon src="icon.png"/>',
  'hwkey-event="enable"',
  'http://tizen.org/privilege/internet',
  'http://tizen.org/privilege/tv.inputdevice',
  'http://tizen.org/privilege/mediacontroller',
  '<tizen:profile name="tv-samsung"/>',
  '<access origin="*" subdomains="true"/>',
];
for (const fragment of requiredXmlFragments) {
  assert(configXml.includes(fragment), `dist/config.xml missing: ${fragment}`);
}

// 3. Validate dist/icon.png is 117x117 PNG
const iconPath = path.join(distDir, 'icon.png');
assert(fs.existsSync(iconPath), 'dist/icon.png missing');
const pngBuf = fs.readFileSync(iconPath);
assert(
  pngBuf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  'dist/icon.png is not a valid PNG signature'
);
const iconWidth = pngBuf.readUInt32BE(16);
const iconHeight = pngBuf.readUInt32BE(20);
assert(
  iconWidth === 117 && iconHeight === 117,
  `dist/icon.png must be 117x117, got ${iconWidth}x${iconHeight}`
);

// 4. Compute total dist size
function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(full) : fs.statSync(full).size;
  }
  return total;
}

const totalBytes = dirSize(distDir);
console.log('✓ Tizen bundle verification passed');
console.log(`  - index.html: relative ./assets/ + $WEBAPIS script present`);
console.log(`  - config.xml: Tizen 5.5+ privileges & hwkey-event="enable" present`);
console.log(`  - icon.png:   ${iconWidth}x${iconHeight} PNG`);
console.log(`  - dist size:  ${(totalBytes / 1024).toFixed(1)} KB`);
