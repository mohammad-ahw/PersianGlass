'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync, spawn } = require('child_process');

const DEFAULT_REPO = 'mohammad-ahw/PersianGlass';
const ALLOWED_DOWNLOAD_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'codeload.github.com',
  'objects.githubusercontent.com',
  'raw.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

function isAllowedGitHubUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return ALLOWED_DOWNLOAD_HOSTS.has(host) || host.endsWith('.githubusercontent.com');
  } catch {
    return false;
  }
}

function normalizeVersion(v) {
  return String(v || '').trim().replace(/^v/i, '');
}

function parseSemver(v) {
  const clean = normalizeVersion(v);
  const m = clean.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    pre: m[4] || '',
  };
}

/**
 * Compares two semver strings.
 * Returns 1 if a > b, -1 if a < b, 0 if equal (or invalid).
 */
function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  for (const key of ['major', 'minor', 'patch']) {
    if (pa[key] > pb[key]) return 1;
    if (pa[key] < pb[key]) return -1;
  }
  if (pa.pre === pb.pre) return 0;
  if (!pa.pre && pb.pre) return 1;
  if (pa.pre && !pb.pre) return -1;
  return pa.pre > pb.pre ? 1 : -1;
}

function pickReleaseAsset(release, { isPackaged = false } = {}) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  if (isPackaged) {
    // A release can carry both the NSIS Setup and the portable exe. The self-updater only swaps
    // the portable launcher in place, so an installer file must never be picked here.
    const exeAsset = assets.find(a =>
      typeof a?.browser_download_url === 'string' &&
      /\.exe$/i.test(a.name || a.browser_download_url) &&
      !/setup|installer/i.test(a.name || a.browser_download_url)
    );
    if (exeAsset) {
      return { url: exeAsset.browser_download_url, kind: 'exe', name: exeAsset.name };
    }
    const zipAsset = assets.find(a =>
      typeof a?.browser_download_url === 'string' &&
      /\.zip$/i.test(a.name || a.browser_download_url)
    );
    if (zipAsset) {
      return { url: zipAsset.browser_download_url, kind: 'zip', name: zipAsset.name };
    }
    return null;
  }

  // Source mode: prefer zipball_url from the release, or tag archive zip.
  if (typeof release?.zipball_url === 'string' && isAllowedGitHubUrl(release.zipball_url)) {
    return { url: release.zipball_url, kind: 'zip', name: `${release.tag_name || 'release'}.zip` };
  }
  return null;
}

async function fetchJson(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'PersianGlass-Updater',
      },
    });
    return { ok: res.ok, status: res.status, data: res.ok ? await res.json() : null };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Checks GitHub for a newer version of PersianGlass.
 * Checks /releases/latest first; in source mode, falls back to main/package.json if no release exists.
 */
async function checkForUpdate(currentVersion, opts = {}) {
  const repo = opts.repo || DEFAULT_REPO;
  const isPackaged = Boolean(opts.isPackaged);
  const cur = normalizeVersion(currentVersion);

  try {
    const relRes = await fetchJson(`https://api.github.com/repos/${repo}/releases/latest`, opts.timeoutMs || 8000);
    if (relRes.ok && relRes.data && relRes.data.tag_name) {
      const remoteVersion = normalizeVersion(relRes.data.tag_name);
      const newer = compareSemver(remoteVersion, cur) > 0;
      const asset = newer ? pickReleaseAsset(relRes.data, { isPackaged }) : null;
      return {
        available: Boolean(newer && asset),
        currentVersion: cur,
        remoteVersion,
        releaseNotes: String(relRes.data.body || '').trim(),
        htmlUrl: relRes.data.html_url || `https://github.com/${repo}/releases`,
        downloadUrl: asset?.url || null,
        assetKind: asset?.kind || null,
        source: 'release',
      };
    }

    // Fallback for source installs when no GitHub Release has been published yet.
    if (!isPackaged) {
      const pkgRes = await fetchJson(`https://raw.githubusercontent.com/${repo}/main/package.json`, opts.timeoutMs || 8000);
      if (pkgRes.ok && pkgRes.data && pkgRes.data.version) {
        const remoteVersion = normalizeVersion(pkgRes.data.version);
        const newer = compareSemver(remoteVersion, cur) > 0;
        return {
          available: newer,
          currentVersion: cur,
          remoteVersion,
          releaseNotes: '',
          htmlUrl: `https://github.com/${repo}`,
          downloadUrl: newer ? `https://github.com/${repo}/archive/refs/heads/main.zip` : null,
          assetKind: newer ? 'zip' : null,
          source: 'branch',
        };
      }
    }

    return {
      available: false,
      currentVersion: cur,
      remoteVersion: cur,
      error: relRes.status === 404 ? 'no-release' : `http-${relRes.status}`,
    };
  } catch (err) {
    return {
      available: false,
      currentVersion: cur,
      remoteVersion: cur,
      error: err?.name === 'AbortError' ? 'timeout' : (err?.message || 'network-error'),
    };
  }
}

async function downloadFile(url, destPath, timeoutMs = 60000) {
  if (!isAllowedGitHubUrl(url)) {
    throw new Error(`Blocked untrusted download URL: ${url}`);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'PersianGlass-Updater' },
    });
    if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
    if (!isAllowedGitHubUrl(res.url)) {
      throw new Error(`Blocked untrusted redirect URL: ${res.url}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1024) {
      throw new Error(`Downloaded file too small (${buf.length} bytes)`);
    }
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, buf);
    return destPath;
  } finally {
    clearTimeout(timer);
  }
}

function findExtractedRoot(stagingDir) {
  if (fs.existsSync(path.join(stagingDir, 'package.json'))) return stagingDir;
  const entries = fs.readdirSync(stagingDir, { withFileTypes: true }).filter(d => d.isDirectory());
  for (const dir of entries) {
    const candidate = path.join(stagingDir, dir.name);
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
  }
  return null;
}

function dependenciesChanged(oldPkgPath, newPkgPath) {
  try {
    const oldPkg = JSON.parse(fs.readFileSync(oldPkgPath, 'utf8'));
    const newPkg = JSON.parse(fs.readFileSync(newPkgPath, 'utf8'));
    return JSON.stringify(oldPkg.dependencies || {}) !== JSON.stringify(newPkg.dependencies || {});
  } catch {
    return false;
  }
}

function psEscape(str) {
  return String(str).replace(/'/g, "''");
}

/**
 * Downloads the update, stages it, spawns a detached PowerShell replacer script,
 * and returns { ok: true }. The caller should immediately quit the app.
 */
async function prepareAndLaunchUpdater(updateInfo, opts = {}) {
  const {
    isPackaged = false,
    appPath = process.cwd(),
    execPath = process.execPath,
    portableExePath = process.env.PORTABLE_EXECUTABLE_FILE || '',
    pid = process.pid,
    workDir = path.join(os.tmpdir(), 'persian-glass-update'),
    logPath = path.join(os.tmpdir(), 'persian-glass-update-apply.log'),
  } = opts;

  if (!updateInfo?.downloadUrl || !updateInfo?.assetKind) {
    throw new Error('Missing update download URL');
  }

  fs.rmSync(workDir, { recursive: true, force: true });
  fs.mkdirSync(workDir, { recursive: true });

  const ext = updateInfo.assetKind === 'exe' ? '.exe' : '.zip';
  const downloadPath = path.join(workDir, `update-${updateInfo.remoteVersion}${ext}`);
  await downloadFile(updateInfo.downloadUrl, downloadPath);

  const scriptPath = path.join(workDir, 'apply-update.ps1');
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  const logHead = `
$ErrorActionPreference = 'Stop'
$log = '${psEscape(logPath)}'
function Write-UpdateLog($msg) { try { Add-Content -LiteralPath $log -Value "$(Get-Date -Format o) $msg" } catch {} }
`;
  let psScript = '';

  if (isPackaged && updateInfo.assetKind === 'exe') {
    const targetExe = portableExePath || execPath;
    psScript = `${logHead}
Write-UpdateLog 'apply: start, waiting for the app to exit'
Wait-Process -Id ${Number(pid)} -Timeout 20 -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500
$src = '${psEscape(downloadPath)}'
$dst = '${psEscape(targetExe)}'
$copied = $false
for ($i = 0; $i -lt 120; $i++) {
  try {
    Copy-Item -LiteralPath $src -Destination $dst -Force
    $copied = $true
    break
  } catch {
    Start-Sleep -Milliseconds 500
  }
}
Write-UpdateLog "apply: copied=$copied to $dst"
# Always relaunch: on a failed copy the old build is still in place, so the widget is never lost.
Start-Process -FilePath $dst
Start-Sleep -Seconds 1
Remove-Item -LiteralPath '${psEscape(workDir)}' -Recurse -Force -ErrorAction SilentlyContinue
`;
  } else {
    const stagingDir = path.join(workDir, 'extracted');
    fs.mkdirSync(stagingDir, { recursive: true });
    execFileSync('powershell.exe', [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-Command',
      `Expand-Archive -LiteralPath '${psEscape(downloadPath)}' -DestinationPath '${psEscape(stagingDir)}' -Force`,
    ], { windowsHide: true, timeout: 60000 });

    const sourceRoot = findExtractedRoot(stagingDir);
    if (!sourceRoot || !fs.existsSync(path.join(sourceRoot, 'main.js'))) {
      throw new Error('Invalid update archive: main.js or package.json missing');
    }

    const targetDir = isPackaged ? path.dirname(execPath) : appPath;
    const needNpmInstall = !isPackaged && dependenciesChanged(
      path.join(targetDir, 'package.json'),
      path.join(sourceRoot, 'package.json')
    );

    const vbsPath = path.join(targetDir, 'Start-Widget.vbs');
    const relaunchCmd = !isPackaged && fs.existsSync(vbsPath)
      ? `Start-Process -FilePath 'wscript.exe' -ArgumentList '"${psEscape(vbsPath)}"'`
      : isPackaged
        ? `Start-Process -FilePath '${psEscape(execPath)}'`
        : `Start-Process -FilePath '${psEscape(execPath)}' -ArgumentList '"${psEscape(targetDir)}"'`;

    const npmInstallBlock = needNpmInstall
      ? `
Push-Location '${psEscape(targetDir)}'
try { & npm.cmd install --omit=dev --no-audit --no-fund 2>$null } catch {}
Pop-Location
`
      : '';

    psScript = `${logHead}
$ErrorActionPreference = 'SilentlyContinue'
Write-UpdateLog 'apply: start, waiting for the app to exit'
Wait-Process -Id ${Number(pid)} -Timeout 20 -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500
$src = '${psEscape(sourceRoot)}'
$dst = '${psEscape(targetDir)}'
$excludeDirs = @('node_modules', '.git', 'dist', '.freebuff', '.cloud-attachments')
Get-ChildItem -LiteralPath $src -Force | ForEach-Object {
  if ($excludeDirs -contains $_.Name) { return }
  $targetItem = Join-Path $dst $_.Name
  if ($_.PSIsContainer) {
    Copy-Item -LiteralPath $_.FullName -Destination $dst -Recurse -Force
  } else {
    for ($i = 0; $i -lt 10; $i++) {
      try {
        Copy-Item -LiteralPath $_.FullName -Destination $targetItem -Force
        break
      } catch {
        Start-Sleep -Milliseconds 300
      }
    }
  }
}
${npmInstallBlock}
${relaunchCmd}
Start-Sleep -Seconds 1
Remove-Item -LiteralPath '${psEscape(workDir)}' -Recurse -Force -ErrorAction SilentlyContinue
`;
  }

  fs.writeFileSync(scriptPath, psScript, 'utf8');

  // The portable build runs under an SFX launcher that owns a Windows job object, and that job is
  // torn down the moment the app exits: any normally spawned (even detached) child is killed with
  // it before it can replace the exe. Creating the replacer through the WMI service hands it to a
  // process outside the job, so it survives the app quitting.
  const relaunch = `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${scriptPath}"`;
  try {
    execFileSync('powershell.exe', [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-Command',
      `Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = '${psEscape(relaunch)}' } | Out-Null`,
    ], { windowsHide: true, timeout: 20000 });
  } catch (err) {
    try {
      fs.appendFileSync(logPath, `${new Date().toISOString()} launcher: WMI create failed (${err?.message || err}); falling back to spawn\n`, 'utf8');
    } catch {}
    // Fall back to a plain detached spawn; it fails on portable builds but works from a source
    // checkout, and the script itself logs what it managed to do either way.
    const child = spawn('powershell.exe', [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-WindowStyle', 'Hidden',
      '-File', scriptPath,
    ], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
  }

  return { ok: true, remoteVersion: updateInfo.remoteVersion };
}

module.exports = {
  DEFAULT_REPO,
  isAllowedGitHubUrl,
  normalizeVersion,
  parseSemver,
  compareSemver,
  pickReleaseAsset,
  checkForUpdate,
  downloadFile,
  findExtractedRoot,
  prepareAndLaunchUpdater,
};
