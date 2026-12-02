'use strict';

const LOGIC = require('./logic');

const EXTRA_METHODS = {
  jafari: { fajr: 16.0, maghrib: 4.0, zuhrShiftMin: 1 },
  mwl: { fajr: 18.0, maghrib: 0.833, zuhrShiftMin: 1 },
  makkah: { fajr: 18.5, maghrib: 0.833, zuhrShiftMin: 1 },
};

function degAng(date, lat, dep) {
  const doy = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 86400000);
  const g = 2 * Math.PI / 365 * (doy - 1);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const R = Math.PI / 180;
  const c = (Math.sin(-dep * R) - Math.sin(lat * R) * Math.sin(decl)) / (Math.cos(lat * R) * Math.cos(decl));
  return c < -1 || c > 1 ? null : Math.acos(c) / R * 4;
}

/**
 * Computes Sun & Azan times via LOGIC.sunTimes / LOGIC.azanTimes (Tehran default)
 * with optional alternative calculation methods and minute offsets.
 */
function computeSunAndAzan(date, latitude, longitude, tzHours = 3.5, method = 'tehran', offs = {}) {
  const tz = (typeof tzHours === 'number' && Number.isFinite(tzHours)) ? tzHours : -date.getTimezoneOffset() / 60;
  const sun = LOGIC.sunTimes(date, latitude, longitude, tz);

  if (method === 'tehran' || !EXTRA_METHODS[method]) {
    const az = LOGIC.azanTimes(date, latitude, longitude, tz, offs);
    return {
      sr: Math.round(sun.sr),
      ss: Math.round(sun.ss),
      sobh: az[0][2],
      zuhr: az[1][2],
      maghrib: az[2][2],
    };
  }

  const cfg = EXTRA_METHODS[method];
  const f = degAng(date, latitude, cfg.fajr) ?? (sun.noon - sun.fajr);
  const mg = degAng(date, latitude, cfg.maghrib) ?? (sun.maghrib - sun.noon);
  return {
    sr: Math.round(sun.sr),
    ss: Math.round(sun.ss),
    sobh: Math.round(sun.noon - f) + (offs.sobh || 0),
    zuhr: Math.round(sun.noon) + cfg.zuhrShiftMin + (offs.zuhr || 0),
    maghrib: Math.round(sun.noon + mg) + (offs.maghrib || 0),
  };
}

module.exports = { computeSunAndAzan };
