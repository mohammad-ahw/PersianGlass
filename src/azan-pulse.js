'use strict';

// Colour, origin and kind also ride in the URL because the overlay window can be revealed before
// this script has registered the pulse:init listener; without this the first pulse frame used the
// CSS fallbacks (orange, default corner, no plane) instead of the requested values.

function applyKind(kind) {
  const isFlight = kind === 'flight';
  const isGoogle = kind === 'google' || kind === 'calendar';
  document.body.classList.toggle('kind-flight', isFlight);
  document.body.classList.toggle('kind-google', isGoogle);
}

try {
  const q = new URLSearchParams(location.search);
  const r = document.documentElement.style;
  const color = q.get('color');
  if (color && /^#[0-9a-f]{6}$/i.test(color)) r.setProperty('--az', color);
  if (q.has('ox')) {
    const ox = Number(q.get('ox'));
    if (Number.isFinite(ox)) r.setProperty('--ox', `${Math.round(ox)}px`);
  }
  if (q.has('oy')) {
    const oy = Number(q.get('oy'));
    if (Number.isFinite(oy)) r.setProperty('--oy', `${Math.round(oy)}px`);
  }
  applyKind(q.get('kind') || '');
} catch {}

window.pulseApi?.onInit(({ color, originX, originY, kind }) => {
  const r = document.documentElement.style;
  if (color) r.setProperty('--az', String(color));
  if (typeof originX === 'number') r.setProperty('--ox', `${Math.round(originX)}px`);
  if (typeof originY === 'number') r.setProperty('--oy', `${Math.round(originY)}px`);
  if (kind) applyKind(String(kind));
});
