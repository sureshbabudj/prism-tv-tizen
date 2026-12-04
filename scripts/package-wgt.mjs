import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = new Set(process.argv.slice(2));
const shouldDeploy = args.has('--deploy');
const unsignedOnly = args.has('--unsigned');
const certProfile = process.env.TIZEN_CERT_PROFILE || 'PrismProfile';
const tvIp = process.env.TV_IP;

const rootDir = process.cwd();
const distDir = path.resolve(rootDir, 'dist');
const outputWgtPath = path.resolve(rootDir, 'prism-tv-tizen.wgt');

function findBinary(name, fallbackRelPath) {
  try {
    const resolved = execSync(`which ${name}`, {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    if (resolved) return resolved;
  } catch {
    // Check default Tizen Studio install path on macOS
  }
  const homeCandidate = path.join(os.homedir(), fallbackRelPath);
  if (fs.existsSync(homeCandidate)) return homeCandidate;
  return null;
}

console.log('1. Building and verifying Tizen web bundle...');
execSync('npm run build && node scripts/verify-tizen-bundle.mjs', {
  stdio: 'inherit',
});

const tizenBin = findBinary('tizen', 'tizen-studio/tools/ide/bin/tizen');
const sdbBin = findBinary('sdb', 'tizen-studio/tools/sdb');

if (unsignedOnly || !tizenBin) {
  if (fs.existsSync(outputWgtPath)) {
    fs.unlinkSync(outputWgtPath);
  }
  console.log('\n2. Packing unsigned prism-tv-tizen.wgt from dist/ (for Apps2Samsung re-signing)...');
  const zipResult = spawnSync('zip', ['-r', outputWgtPath, '.', '-x', '*.wgt'], {
    cwd: distDir,
    stdio: 'inherit',
  });
  if (zipResult.status !== 0) {
    process.exit(zipResult.status ?? 1);
  }
  const stats = fs.statSync(outputWgtPath);
  console.log(
    `\n✓ Created ${path.basename(outputWgtPath)} (${(stats.size / 1024).toFixed(1)} KB)`
  );
  console.log(
    '  Use Apps2Samsung on Android (it will sign with your TV DUID + Samsung account) or sign via VS Code TizenTV.'
  );
  process.exit(0);
}

console.log(`\n2. Packaging signed .wgt using profile "${certProfile}"...`);
const pkgResult = spawnSync(
  tizenBin,
  ['package', '-t', 'wgt', '-s', certProfile, '--', 'dist'],
  { stdio: 'inherit' }
);
if (pkgResult.status !== 0) {
  process.exit(pkgResult.status ?? 1);
}

if (!shouldDeploy) {
  console.log('\n✓ Signed .wgt package generated inside dist/');
  process.exit(0);
}

if (!tvIp) {
  console.error('\n✖ Set TV_IP=<your-samsung-tv-ip> to deploy over Wi-Fi.');
  process.exit(1);
}

if (sdbBin) {
  console.log(`\n3. Connecting SDB to Samsung TV (${tvIp})...`);
  spawnSync(sdbBin, ['connect', tvIp], { stdio: 'inherit' });
}

const wgtFile = fs
  .readdirSync(distDir)
  .find((f) => f.endsWith('.wgt'));

if (!wgtFile) {
  console.error('✖ No .wgt file found in dist/ after packaging.');
  process.exit(1);
}

console.log(`\n4. Installing dist/${wgtFile} onto TV...`);
const installResult = spawnSync(
  tizenBin,
  ['install', '-n', path.join('dist', wgtFile), '-t', tvIp],
  { stdio: 'inherit' }
);
process.exit(installResult.status ?? 0);
