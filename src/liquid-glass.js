'use strict';

/*
 * liquid-glass.js - plain JS for Electron renderer (CSP-safe: only CSS custom properties are set)
 *
 * The backdrop is NOT done with backdrop-filter: on the transparent widget window Chromium tears
 * the backdrop apart (black smear, clipped corners, banding). Instead widget.html draws the piece
 * of wallpaper that sits behind the card (.wall-blur) and this module drives its blur/saturation
 * and the overlay layers, so the result is deterministic and never breaks.
 *
 * Two mutually exclusive modes, each 0..100 (0 = no effect, 100 = full):
 *   MATTE: blur 0->34px | white 0->0.30 | scrim 0.16->0.42 | saturate 100->115% | brightness 100->104% | shine .04->.16
 *   GLASS: blur 0->12px (curved, so low strengths still frost) | white 0->0.09 | scrim 0.10->0.28
 *          saturate 100->128% | brightness 100->106% | shine .05->.80
 */
(function () {
  const clamp01 = n => Math.min(100, Math.max(0, Number(n) || 0)) / 100;

  function matteVars(a) {
    const t = clamp01(a);
    return {
      blur: (34 * t).toFixed(1) + 'px',
      tint: 'rgba(255,255,255,' + (0.3 * t).toFixed(3) + ')',
      scrim: (0.16 + 0.26 * t).toFixed(3),
      sat: Math.round(100 + 15 * t) + '%',
      bright: (1 + 0.04 * t).toFixed(3),
      shine: (0.04 + 0.12 * t).toFixed(2),
    };
  }

  function glassVars(a) {
    const t = clamp01(a);
    return {
      blur: (12 * Math.pow(t, 0.6)).toFixed(1) + 'px',
      tint: 'rgba(255,255,255,' + (0.09 * t).toFixed(3) + ')',
      scrim: (0.1 + 0.18 * t).toFixed(3),
      sat: Math.round(100 + 28 * t) + '%',
      bright: (1 + 0.06 * t).toFixed(3),
      shine: (0.05 + 0.75 * t).toFixed(2),
    };
  }

  function apply(hostEl, opts) {
    const state = {
      enabled: true,
      mode: (opts && opts.mode) === 'matte' ? 'matte' : 'glass',
      amounts: { matte: 3, glass: 3 },
    };
    if (opts && typeof opts.amount === 'number') state.amounts[state.mode] = opts.amount;

    let tint = hostEl.querySelector(':scope > .lg__tint');
    let shine = hostEl.querySelector(':scope > .lg__shine');
    if (!tint || !shine) {
      tint = document.createElement('div');
      tint.className = 'lg__tint';
      shine = document.createElement('div');
      shine.className = 'lg__shine';
      [tint, shine].forEach(n => n.setAttribute('aria-hidden', 'true'));
      hostEl.append(tint, shine);
    }

    function render() {
      const reset = () => {
        hostEl.style.setProperty('--lg-blur', '0px');
        hostEl.style.setProperty('--lg-tint', 'transparent');
        hostEl.style.setProperty('--lg-scrim', '0');
        hostEl.style.setProperty('--lg-sat', '100%');
        hostEl.style.setProperty('--lg-bright', '1');
        hostEl.style.setProperty('--lg-shine', '0');
        hostEl.style.setProperty('--lg-pad', '0px');
      };
      if (!state.enabled) { reset(); return; }
      const v = (state.mode === 'matte' ? matteVars : glassVars)(state.amounts[state.mode]);
      const blurPx = parseFloat(v.blur) || 0;
      // The blurred copy is grown past the card so its fading blur edge is always clipped away.
      hostEl.style.setProperty('--lg-pad', (blurPx > 0 ? Math.ceil(blurPx * 2.5) + 2 : 0) + 'px');
      hostEl.style.setProperty('--lg-blur', v.blur);
      hostEl.style.setProperty('--lg-tint', v.tint);
      hostEl.style.setProperty('--lg-scrim', v.scrim);
      hostEl.style.setProperty('--lg-sat', v.sat);
      hostEl.style.setProperty('--lg-bright', v.bright);
      hostEl.style.setProperty('--lg-shine', v.shine);
    }
    render();

    return {
      setEnabled(flag) { state.enabled = Boolean(flag); render(); },
      setAmount(n) { state.amounts[state.mode] = n; render(); },
      setAmounts(matteAmt, glassAmt) {
        if (typeof matteAmt === 'number') state.amounts.matte = matteAmt;
        if (typeof glassAmt === 'number') state.amounts.glass = glassAmt;
        render();
      },
      setMode(m) { state.mode = m === 'matte' ? 'matte' : 'glass'; render(); },
      getAmount() { return state.amounts[state.mode]; },
      getMode() { return state.mode; },
    };
  }

  const api = { apply, matteVars, glassVars };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.LiquidGlass = api;
})();
