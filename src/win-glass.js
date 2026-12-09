'use strict';

const koffi = require('koffi');
const { execFile } = require('child_process');

const user32 = koffi.load('user32.dll');
const dwmapi = koffi.load('dwmapi.dll');
const gdi32 = koffi.load('gdi32.dll');
const shell32 = koffi.load('shell32.dll');

const ACCENT_POLICY = koffi.struct('ACCENT_POLICY', {
  AccentState: 'uint32',
  AccentFlags: 'uint32',
  GradientColor: 'uint32',
  AnimationId: 'uint32',
});

const WINCOMPATTRDATA = koffi.struct('WINDOWCOMPOSITIONATTRIBDATA', {
  Attribute: 'uint32',
  Data: koffi.pointer(ACCENT_POLICY),
  SizeOfData: 'uintptr_t',
});

const RECT = koffi.struct('RECT', {
  left: 'int32',
  top: 'int32',
  right: 'int32',
  bottom: 'int32',
});

const DwmSetWindowAttribute = dwmapi.func('long __stdcall DwmSetWindowAttribute(uintptr_t hwnd, uint32 dwAttribute, uint32* pvAttribute, uint32 cbAttribute)');
const DwmGetWindowAttribute = dwmapi.func('long __stdcall DwmGetWindowAttribute(uintptr_t hwnd, uint32 dwAttribute, void* pvAttribute, uint32 cbAttribute)');
const GetWindowRect = user32.func('bool __stdcall GetWindowRect(uintptr_t hwnd, void* lpRect)');
const ReleaseCapture = user32.func('bool __stdcall ReleaseCapture()');
const SendMessageW = user32.func('intptr_t __stdcall SendMessageW(uintptr_t hwnd, uint32 msg, uintptr_t wParam, intptr_t lParam)');
const PostMessageW = user32.func('bool __stdcall PostMessageW(uintptr_t hwnd, uint32 msg, uintptr_t wParam, intptr_t lParam)');
const SetWindowPos = user32.func('bool __stdcall SetWindowPos(uintptr_t hwnd, uintptr_t hwndInsertAfter, int x, int y, int cx, int cy, uint32 flags)');
const IsIconic = user32.func('bool __stdcall IsIconic(uintptr_t hwnd)');
const IsWindow = user32.func('bool __stdcall IsWindow(uintptr_t hwnd)');
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(uintptr_t hwnd)');
const FindWindowW = user32.func('uintptr_t __stdcall FindWindowW(str16 lpClassName, str16 lpWindowName)');
const FindWindowExW = user32.func('uintptr_t __stdcall FindWindowExW(uintptr_t hParent, uintptr_t hChildAfter, str16 lpClassName, str16 lpWindowName)');
const GetShellWindow = user32.func('uintptr_t __stdcall GetShellWindow()');
const GetWindow = user32.func('uintptr_t __stdcall GetWindow(uintptr_t hwnd, uint32 uCmd)');
const GetForegroundWindow = user32.func('uintptr_t __stdcall GetForegroundWindow()');
const GetClassNameW = user32.func('int __stdcall GetClassNameW(uintptr_t hwnd, str16 lpClassName, int nMaxCount)');
const SetWindowCompositionAttribute = user32.func('bool __stdcall SetWindowCompositionAttribute(uintptr_t hwnd, WINDOWCOMPOSITIONATTRIBDATA* data)');
const CreateRoundRectRgn = gdi32.func('uintptr_t __stdcall CreateRoundRectRgn(int x1, int y1, int x2, int y2, int cx, int cy)');
const SetWindowRgn = user32.func('int __stdcall SetWindowRgn(uintptr_t hwnd, uintptr_t hrgn, bool redraw)');
const SHQueryUserNotificationState = shell32.func('long __stdcall SHQueryUserNotificationState(int32* pquns)');

let GetWindowLongPtrW, SetWindowLongPtrW;
try {
  GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(uintptr_t hwnd, int nIndex)');
  SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(uintptr_t hwnd, int nIndex, intptr_t dwNewLong)');
} catch {
  GetWindowLongPtrW = user32.func('long __stdcall GetWindowLongW(uintptr_t hwnd, int nIndex)');
  SetWindowLongPtrW = user32.func('long __stdcall SetWindowLongW(uintptr_t hwnd, int nIndex, long dwNewLong)');
}

const WM_NCLBUTTONDOWN = 0x00A1;
const WM_NCACTIVATE = 0x0086;
const HTCAPTION = 2;

const SWP_NOSIZE = 0x0001;
const SWP_NOMOVE = 0x0002;
const SWP_NOACTIVATE = 0x0010;
const SWP_FRAMECHANGED = 0x0020;
const HWND_TOP = 0n;
const GW_HWNDPREV = 3;

const GWL_EXSTYLE = -20;
const GWLP_HWNDPARENT = -8;
const WS_EX_TOOLWINDOW = 0x00000080n;
const WS_EX_NOACTIVATE = 0x08000000n;

const WCA_ACCENT_POLICY = 19;
const ACCENT_DISABLED = 0;
const ACCENT_ENABLE_ACRYLICBLURBEHIND = 4;

const DWMWA_USE_IMMERSIVE_DARK_MODE = 20;
const DWMWA_WINDOW_CORNER_PREFERENCE = 33;
const DWMWA_BORDER_COLOR = 34;

const DWMWCP_DEFAULT = 0;
const DWMWCP_DONOTROUND = 1;
const DWMWCP_ROUND = 2;
const DWMWCP_ROUNDSMALL = 3;
const DWMWA_COLOR_NONE = 0xFFFFFFFE;

function bufferToHwnd(handleBuf) {
  if (!handleBuf || handleBuf.length < 4) return 0n;
  return handleBuf.length >= 8 ? handleBuf.readBigUInt64LE(0) : BigInt(handleBuf.readUInt32LE(0));
}

function findDesktopShellHost() {
  try {
    const progman = FindWindowW('Progman', null);
    if (progman) {
      const defView = FindWindowExW(progman, 0n, 'SHELLDLL_DefView', null);
      if (defView) return BigInt(progman);
    }
    let ww = 0n;
    while (true) {
      ww = FindWindowExW(0n, ww, 'WorkerW', null);
      if (!ww) break;
      const defView = FindWindowExW(ww, 0n, 'SHELLDLL_DefView', null);
      if (defView) return BigInt(ww);
    }
    const shell = GetShellWindow();
    if (shell) return BigInt(shell);
    if (progman) return BigInt(progman);
  } catch {}
  return 0n;
}

function isDesktopForeground() {
  try {
    const fg = GetForegroundWindow();
    if (!fg) return false;
    const buf = Buffer.alloc(128);
    const len = GetClassNameW(fg, buf, 64);
    if (len <= 0) return false;
    const cls = buf.toString('utf16le', 0, len * 2);
    return cls === 'Progman' || cls === 'WorkerW';
  } catch {
    return false;
  }
}

/**
 * Returns true when no visible, non-cloaked application window overlaps the widget's bounds
 * (i.e. the widget sits on the clear desktop and should not vanish when returning to its layer).
 */
function isWidgetOnClearDesktop(win, screenRect = null) {
  try {
    if (!win || win.isDestroyed()) return true;
    const selfHwnd = bufferToHwnd(win.getNativeWindowHandle());
    const mb = screenRect || win.getBounds();
    const wx1 = mb.x;
    const wy1 = mb.y;
    const wx2 = mb.x + mb.width;
    const wy2 = mb.y + mb.height;

    const desktopShell = findDesktopShellHost();
    const skipClasses = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'NotifyIconOverflowWindow', 'Windows.UI.Core.CoreWindow']);
    const rectBuf = Buffer.alloc(16);
    const cloakedBuf = Buffer.alloc(4);
    const clsBuf = Buffer.alloc(128);

    // Walk top-level windows from top to bottom in z-order (GW_HWNDNEXT = 2)
    let cur = GetWindow(selfHwnd, 2);
    let steps = 0;
    while (cur && steps < 400) {
      steps += 1;
      const curBig = BigInt(cur);
      if (desktopShell && curBig === desktopShell) break;
      if (curBig !== selfHwnd && IsWindowVisible(cur) && !IsIconic(cur)) {
        const len = GetClassNameW(cur, clsBuf, 64);
        const cls = len > 0 ? clsBuf.toString('utf16le', 0, len * 2) : '';
        if (!skipClasses.has(cls)) {
          const exStyle = BigInt(GetWindowLongPtrW(cur, GWL_EXSTYLE));
          const isTool = (exStyle & WS_EX_TOOLWINDOW) !== 0n;
          if (!isTool) {
            cloakedBuf.writeUInt32LE(0, 0);
            const hr = DwmGetWindowAttribute(cur, 14 /* DWMWA_CLOAKED */, cloakedBuf, 4);
            const cloaked = hr === 0 && cloakedBuf.readUInt32LE(0) !== 0;
            if (!cloaked && GetWindowRect(cur, rectBuf)) {
              const left = rectBuf.readInt32LE(0);
              const top = rectBuf.readInt32LE(4);
              const right = rectBuf.readInt32LE(8);
              const bottom = rectBuf.readInt32LE(12);
              const w = right - left;
              const h = bottom - top;
              if (w > 4 && h > 4 && left < wx2 && right > wx1 && top < wy2 && bottom > wy1) {
                return false;
              }
            }
          }
        }
      }
      cur = GetWindow(cur, 2);
    }
    return true;
  } catch {
    return isDesktopForeground();
  }
}

/**
 * Applies either Win32 composition Acrylic blur (supports 5%-100% alpha with transparent Electron window)
 * or system Acrylic material (used by menus/settings windows).
 */
function applyNativeGlass(browserWin, {
  mode = 'acrylic',
  cornerMode = 'round',
  tone = 'neutral',
  blurStrength = 25,
  accentBgr = 0x20130e,
  useSystemMaterial = false,
  material = 'acrylic',
} = {}) {
  if (!browserWin || browserWin.isDestroyed()) return;
  const hwnd = bufferToHwnd(browserWin.getNativeWindowHandle());
  if (!hwnd) return;

  const isLight = tone === 'light';
  DwmSetWindowAttribute(hwnd, DWMWA_USE_IMMERSIVE_DARK_MODE, new Uint32Array([isLight ? 0 : 1]), 4);

  if (mode === 'none') {
    try {
      SetWindowCompositionAttribute(hwnd, {
        Attribute: WCA_ACCENT_POLICY,
        Data: { AccentState: ACCENT_DISABLED, AccentFlags: 0, GradientColor: 0, AnimationId: 0 },
        SizeOfData: 16,
      });
    } catch {}
    try { SetWindowRgn(hwnd, 0n, true); } catch {}
    DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, new Uint32Array([DWMWCP_DEFAULT]), 4);
    return;
  }

  const cornerPref = cornerMode === 'square'
    ? DWMWCP_DONOTROUND
    : cornerMode === 'small'
      ? DWMWCP_ROUNDSMALL
      : DWMWCP_ROUND;
  DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, new Uint32Array([cornerPref]), 4);
  DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, new Uint32Array([DWMWA_COLOR_NONE]), 4);

  if (useSystemMaterial) {
    const mat = material === 'mica' || material === 'tabbed' || material === 'none' ? material : 'acrylic';
    try { browserWin.setBackgroundMaterial(mat); } catch {}
    // DWM fades the system backdrop to a solid colour as soon as the window is no longer
    // non-client active; that is what made the card turn flat after clicking away from it.
    // Reporting NC activation keeps the acrylic painted on this unfocused desktop widget
    // (the same workaround Windows Terminal uses), without changing real input focus.
    try { SendMessageW(hwnd, WM_NCACTIVATE, 1n, -1n); } catch {}
    return;
  }

  // Variable Acrylic blur strength (5%..100%) on transparent BrowserWindow
  const pct = Math.max(5, Math.min(100, Number(blurStrength) || 25));
  const alpha = Math.max(10, Math.min(238, Math.round((pct / 100) * 230)));
  let bgr = 0x1e130e;
  if (tone === 'light') bgr = 0xf4ecf0;
  else if (tone === 'neutral') bgr = 0x1e1612;
  else if (tone === 'accent' && accentBgr) bgr = accentBgr & 0xffffff;

  const gradientColor = (((alpha & 0xff) << 24) | (bgr & 0xffffff)) >>> 0;
  try {
    SetWindowCompositionAttribute(hwnd, {
      Attribute: WCA_ACCENT_POLICY,
      Data: {
        AccentState: ACCENT_ENABLE_ACRYLICBLURBEHIND,
        AccentFlags: 2,
        GradientColor: gradientColor,
        AnimationId: 0,
      },
      SizeOfData: 16,
    });
  } catch {}
}

function applyRoundedRegion(browserWin, widthDip, heightDip, radiusDip = 22, scaleFactor = 1) {
  if (!browserWin || browserWin.isDestroyed()) return;
  const hwnd = bufferToHwnd(browserWin.getNativeWindowHandle());
  if (!hwnd) return;
  try {
    const pxW = Math.max(10, Math.round(widthDip * scaleFactor));
    const pxH = Math.max(10, Math.round(heightDip * scaleFactor));
    const pxDiam = Math.max(2, Math.round(radiusDip * 2 * scaleFactor));
    const rgn = CreateRoundRectRgn(0, 0, pxW + 1, pxH + 1, pxDiam, pxDiam);
    if (rgn) SetWindowRgn(hwnd, rgn, true);
  } catch {}
}

/**
 * Sets WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE and attaches GWLP_HWNDPARENT to the Explorer
 * desktop shell host (Progman/WorkerW) in desktop mode so Win+D / Show Desktop keeps it visible.
 */
function applyWidgetWindowFlags(browserWin, attachToDesktop = true) {
  if (!browserWin || browserWin.isDestroyed()) return;
  const hwnd = bufferToHwnd(browserWin.getNativeWindowHandle());
  if (!hwnd) return;
  try {
    const cur = BigInt(GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
    const next = cur | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
    if (next !== cur) {
      SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
      SetWindowPos(hwnd, 0n, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
    }
    if (attachToDesktop) {
      const host = findDesktopShellHost();
      if (host && IsWindow(host)) {
        const curOwner = BigInt(GetWindowLongPtrW(hwnd, GWLP_HWNDPARENT));
        if (curOwner !== host) {
          SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, host);
        }
      }
    } else {
      SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, 0n);
    }
  } catch {}
}

function isWindowMinimized(browserWin) {
  if (!browserWin || browserWin.isDestroyed()) return false;
  const hwnd = bufferToHwnd(browserWin.getNativeWindowHandle());
  if (!hwnd) return false;
  try { return Boolean(IsIconic(hwnd)); } catch { return false; }
}

function isUserInFullscreenApp() {
  try {
    const out = new Int32Array(1);
    const hr = SHQueryUserNotificationState(out);
    if (hr === 0) {
      return out[0] === 2 || out[0] === 3 || out[0] === 4;
    }
  } catch {}
  return false;
}

function beginNativeDrag(browserWin) {
  if (!browserWin || browserWin.isDestroyed()) return;
  const hwnd = bufferToHwnd(browserWin.getNativeWindowHandle());
  if (!hwnd) return;
  ReleaseCapture();
  PostMessageW(hwnd, WM_NCLBUTTONDOWN, BigInt(HTCAPTION), 0n);
}

/**
 * Places the widget strictly directly above the Desktop Icons host (Progman/WorkerW) and below
 * every visible non-shell application window. Unlike HWND_BOTTOM, this never sinks behind
 * the desktop wallpaper when Show Desktop / Win+D raises Explorer's desktop layer.
 */
function ensureDesktopZOrder(browserWin) {
  if (!browserWin || browserWin.isDestroyed()) return;
  const hwnd = bufferToHwnd(browserWin.getNativeWindowHandle());
  if (!hwnd) return;
  applyWidgetWindowFlags(browserWin, true);
  try {
    const host = findDesktopShellHost();
    if (!host || !IsWindow(host)) return;

    let prev = GetWindow(host, GW_HWNDPREV);
    let guard = 0;
    while (prev && guard++ < 256) {
      if (BigInt(prev) === hwnd) {
        return; // Already sitting directly above desktopHost
      }
      if (IsWindowVisible(prev)) {
        break;
      }
      prev = GetWindow(prev, GW_HWNDPREV);
    }
    const insertAfter = prev ? BigInt(prev) : HWND_TOP;
    SetWindowPos(hwnd, insertAfter, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
  } catch {}
}

function sendToDesktopBottom(browserWin) {
  ensureDesktopZOrder(browserWin);
}

function bringAboveDesktopWhenShowDesktop(browserWin) {
  ensureDesktopZOrder(browserWin);
}

let cachedSystemFonts = null;
function getInstalledWindowsFonts() {
  if (cachedSystemFonts) return Promise.resolve(cachedSystemFonts);
  return new Promise(resolve => {
    const script = `
      Add-Type -AssemblyName System.Drawing
      (New-Object System.Drawing.Text.InstalledFontCollection).Families |
        ForEach-Object { $_.Name } |
        Sort-Object -Unique
    `;
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, maxBuffer: 1024 * 1024 }, (err, stdout) => {
      if (err || !stdout) {
        resolve(['IRANYekanX', 'IRANSansX', 'Segoe UI Variable Text', 'Segoe UI', 'Tahoma']);
        return;
      }
      const list = stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      cachedSystemFonts = list;
      resolve(list);
    });
  });
}

module.exports = {
  applyNativeGlass,
  applyRoundedRegion,
  applyWidgetWindowFlags,
  isWindowMinimized,
  isDesktopForeground,
  isWidgetOnClearDesktop,
  isUserInFullscreenApp,
  beginNativeDrag,
  ensureDesktopZOrder,
  sendToDesktopBottom,
  bringAboveDesktopWhenShowDesktop,
  getInstalledWindowsFonts,
};
