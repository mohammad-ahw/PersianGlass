'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const appearance = require('../src/appearance');

test('appearance: maps glassOpacity and adaptive contrast to --glass-tint', () => {
  const base = appearance.computeAppearance({ glassOpacity: 28, adaptiveContrast: true, windowsAccent: { wallLuminance: 0.12 } });
  assert.equal(base.vars['--glass-tint'], '0.28');
  assert.equal(base.classes['high-scrim'], false);

  const bright = appearance.computeAppearance({ glassOpacity: 20, adaptiveContrast: true, windowsAccent: { wallLuminance: 0.7 } });
  assert.equal(bright.classes['high-scrim'], true);
  assert.ok(Number(bright.vars['--glass-tint']) >= 0.52);

  const brightDisabled = appearance.computeAppearance({ glassOpacity: 20, adaptiveContrast: false, windowsAccent: { wallLuminance: 0.7 } });
  assert.equal(brightDisabled.classes['high-scrim'], false);
  assert.equal(brightDisabled.vars['--glass-tint'], '0.20');
});

test('appearance: clamps --glass-blur between 0px and 12px', () => {
  assert.equal(appearance.computeAppearance({ glassFrost: 0 }).vars['--glass-blur'], '0.0px');
  assert.equal(appearance.computeAppearance({ glassFrost: 100 }).vars['--glass-blur'], '12.0px');
  assert.equal(appearance.computeAppearance({ glassFrost: 999 }).vars['--glass-blur'], '12.0px');
  const def = appearance.computeAppearance({ glassFrost: 55 });
  assert.equal(def.vars['--glass-blur'], '6.6px');
});

test('appearance: maps glassBorderAlpha to --rim in [0, 1.5] with default 1', () => {
  assert.equal(appearance.computeAppearance({ glassBorderAlpha: 0 }).vars['--rim'], '0.00');
  assert.equal(appearance.computeAppearance({ glassBorderAlpha: 22 }).vars['--rim'], '1.00');
  assert.equal(appearance.computeAppearance({ glassBorderAlpha: 60 }).vars['--rim'], '1.50');
  assert.equal(appearance.computeAppearance({ glassBorderAlpha: 65 }).vars['--rim'], '1.50');
});

test('appearance: toggles cart--border-simple based on glassSheen', () => {
  assert.equal(appearance.computeAppearance({ glassSheen: true }).classes['cart--border-simple'], false);
  assert.equal(appearance.computeAppearance({ glassSheen: false }).classes['cart--border-simple'], true);
});
