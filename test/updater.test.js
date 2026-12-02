'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const updater = require('../src/updater');

test('updater: compareSemver handles v-prefix, minor/patch, and prereleases', () => {
  assert.equal(updater.compareSemver('v2.0.1', '2.0.0'), 1);
  assert.equal(updater.compareSemver('2.1.0', '2.0.9'), 1);
  assert.equal(updater.compareSemver('2.0.0', 'v2.0.0'), 0);
  assert.equal(updater.compareSemver('1.9.9', '2.0.0'), -1);
  assert.equal(updater.compareSemver('2.0.0', '2.0.0-beta.1'), 1);
  assert.equal(updater.compareSemver('2.0.0-beta.2', '2.0.0-beta.1'), 1);
});

test('updater: isAllowedGitHubUrl only allows HTTPS GitHub hosts', () => {
  assert.equal(updater.isAllowedGitHubUrl('https://github.com/mohammad-ahw/PersianGlass/archive/refs/heads/main.zip'), true);
  assert.equal(updater.isAllowedGitHubUrl('https://objects.githubusercontent.com/some/asset.exe'), true);
  assert.equal(updater.isAllowedGitHubUrl('http://github.com/mohammad-ahw/PersianGlass'), false);
  assert.equal(updater.isAllowedGitHubUrl('https://evil.example.com/update.exe'), false);
});

test('updater: pickReleaseAsset selects exe for packaged and zipball for source', () => {
  const release = {
    tag_name: 'v2.1.0',
    zipball_url: 'https://api.github.com/repos/mohammad-ahw/PersianGlass/zipball/v2.1.0',
    assets: [
      { name: 'Persian-Glass-Widget-2.1.0.exe', browser_download_url: 'https://github.com/mohammad-ahw/PersianGlass/releases/download/v2.1.0/Persian-Glass-Widget-2.1.0.exe' },
    ],
  };

  const pkgAsset = updater.pickReleaseAsset(release, { isPackaged: true });
  assert.equal(pkgAsset.kind, 'exe');

  const srcAsset = updater.pickReleaseAsset(release, { isPackaged: false });
  assert.equal(srcAsset.kind, 'zip');
});

test('updater: findExtractedRoot locates nested GitHub archive root', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pgw-test-'));
  try {
    const nested = path.join(tmp, 'PersianGlass-main');
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(path.join(nested, 'package.json'), '{"name":"persian-glass-widget"}');
    assert.equal(updater.findExtractedRoot(tmp), nested);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
