'use strict';

/*
 * appearance.js - pure glass/background math shared by the renderer and the tests.
 *
 * The CSS in widget.css owns the layers (--bg-frost / --bg-tone / --bg-alpha) and the single
 * border ring drawn by .w::after. This module only decides the values, so a test can enumerate
 * every tone x effect x sheen combination without a browser.
 *
 * Contract enforced by test/appearance.test.js:
 *   borderAlpha 0            -> the ring is fully transparent in every combination
 *   sheen off                -> every white inset highlight multiplies to 0
 *
 * The card colour is no longer a setting: it always comes from the wallpaper sample under the
 * card mixed with the Windows accent (see accentGlassRgb), so there are no fixed tone boards.
 */
(function () {
  const clamp = (v, lo, hi, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  };

  // #[lum] brightness under the card (>0.38 means a bright wallpaper needs a darker scrim).
  const BRIGHT_WALL_LUM = 0.38;

  /** Scrim alpha applied by the high-scrim fallback for a given wallpaper luminance. */
  function highScrimAlpha(luminance) {
    const lum = clamp(luminance, 0, 1, 0.12);
    return Math.min(0.66, 0.52 + Math.max(0, lum - BRIGHT_WALL_LUM) * 0.5);
  }

  /**
   * Card tint for the 'accent' tone. Mixing the Windows accent colour into the wallpaper sample
   * keeps the board visibly different from the fixed neutral tone even on a dark/grey wallpaper,
   * where the sample alone collapses onto neutral (they were ~3/255 apart before).
   *
   * @param {number[]|null} wallRgb sample of the wallpaper under the widget (null when unreadable)
   * @param {number[]} accentRgb the Windows accent colour (Windows' default blue as fallback)
   * @returns {number[]} [r,g,b] for --glass-rgb
   */
  const ACCENT_WEIGHT = 0.55;
  function accentGlassRgb(wallRgb, accentRgb) {
    const wall = Array.isArray(wallRgb) && wallRgb.length >= 3 ? wallRgb : null;
    const acc = Array.isArray(accentRgb) && accentRgb.length >= 3 ? accentRgb : [0, 120, 212];
    const mix = [0, 1, 2].map(i => (wall ? wall[i] * (1 - ACCENT_WEIGHT) + acc[i] * ACCENT_WEIGHT : acc[i]));
    return [
      Math.round(mix[0] * 0.36 + 10),
      Math.round(mix[1] * 0.36 + 13),
      Math.round(mix[2] * 0.36 + 20),
    ];
  }

  /**
   * @param {object} s widget state (glassOpacity, glassBorderAlpha, glassSheen, ...)
   * @returns {{vars: Object<string,string>, classes: Object<string,boolean>, info: object}}
   */
  function computeAppearance(s) {
    const src = s || {};
    const opacityPct = clamp(src.glassOpacity, 0, 88, 28);
    const opNorm = opacityPct / 100;
    const frostScale = Math.min(1, opNorm / 0.12);
    const borderPct = clamp(src.glassBorderAlpha, 0, 65, 22);
    const borderAlpha = borderPct / 100;
    const sheenOn = src.glassSheen === false ? 0 : 1;
    const luminance = clamp(src.windowsAccent?.wallLuminance, 0, 1, 0.12);
    const adaptive = src.adaptiveContrast !== false;
    const highScrim = adaptive && luminance > BRIGHT_WALL_LUM && opNorm < 0.5;
    const scrimAlpha = highScrim ? highScrimAlpha(luminance) : 0;
    const shadowAlpha = src.shadowMode === 'strong' ? 0.36 : src.shadowMode === 'none' ? 0 : 0.2;

    return {
      vars: {
        '--glass-alpha': opNorm.toFixed(2),
        '--hs-alpha': scrimAlpha.toFixed(2),
        '--frost-top': (frostScale * (0.06 + opNorm * 0.14)).toFixed(3),
        '--frost-mid': (frostScale * (0.015 + opNorm * 0.045)).toFixed(3),
        '--border-alpha': borderAlpha.toFixed(2),
        '--border-rgb': '255,255,255',
        '--sheen-on': sheenOn ? '1' : '0',
        '--shadow-alpha': shadowAlpha.toFixed(2),
      },
      classes: {
        'high-scrim': highScrim,
        'no-sheen': sheenOn === 0,
      },
      info: {
        opacityPct,
        borderPct,
        borderAlpha,
        sheenOn,
        highScrim,
        scrimAlpha,
      },
    };
  }

  /** Applies a computed appearance to the document root and the card element (DOM-thin). */
  function applyAppearance(doc, wEl, appearance) {
    const root = doc.documentElement;
    for (const [name, value] of Object.entries(appearance.vars)) root.style.setProperty(name, value);
    if (wEl) {
      for (const [name, on] of Object.entries(appearance.classes)) {
        wEl.classList.toggle(name, Boolean(on));
      }
    }
    return appearance;
  }

  /** Resolves `rgba(a,b,c,ALPHA)` alphas of a box-shadow string (used by the CSS contract test). */
  function rgbaAlphas(cssValue) {
    const out = [];
    const re = /rgba\(\s*[^)]*?,\s*([0-9.]+)\s*\)/gi;
    let m;
    while ((m = re.exec(String(cssValue)))) out.push(Number(m[1]));
    return out;
  }

  const api = { computeAppearance, applyAppearance, highScrimAlpha, accentGlassRgb, rgbaAlphas, BRIGHT_WALL_LUM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.WidgetAppearance = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.WidgetAppearance = api;
})();
