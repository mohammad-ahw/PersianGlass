'use strict';

const calendar = require('./calendar');
const LOGIC = require('./logic');

const PRESET_CITIES = [
  { name: 'تهران', subTitle: 'ایران', latitude: 35.6892, longitude: 51.3890 },
  { name: 'مشهد', subTitle: 'خراسان رضوی', latitude: 36.2605, longitude: 59.6168 },
  { name: 'اصفهان', subTitle: 'ایران', latitude: 32.6539, longitude: 51.6660 },
  { name: 'شیراز', subTitle: 'فارس', latitude: 29.5918, longitude: 52.5837 },
  { name: 'تبریز', subTitle: 'آذربایجان شرقی', latitude: 38.0962, longitude: 46.2738 },
  { name: 'کرج', subTitle: 'البرز', latitude: 35.8400, longitude: 50.9391 },
  { name: 'اهواز', subTitle: 'خوزستان', latitude: 31.3183, longitude: 48.6706 },
  { name: 'قم', subTitle: 'ایران', latitude: 34.6416, longitude: 50.8746 },
  { name: 'رشت', subTitle: 'گیلان', latitude: 37.2808, longitude: 49.5832 },
  { name: 'کرمانشاه', subTitle: 'ایران', latitude: 34.3142, longitude: 47.0650 },
  { name: 'یزد', subTitle: 'ایران', latitude: 31.8974, longitude: 54.3569 },
  { name: 'کرمان', subTitle: 'ایران', latitude: 30.2839, longitude: 57.0834 },
  { name: 'ارومیه', subTitle: 'آذربایجان غربی', latitude: 37.5527, longitude: 45.0761 },
  { name: 'ساری', subTitle: 'مازندران', latitude: 36.5659, longitude: 53.0586 },
  { name: 'بندرعباس', subTitle: 'هرمزگان', latitude: 27.1832, longitude: 56.2666 },
];

const WMO_LABELS = {
  0: 'آفتابی', 1: 'عمدتاً صاف', 2: 'نیمه‌ابری', 3: 'ابری',
  45: 'مه‌آلود', 48: 'مه یخ‌زده',
  51: 'نم‌نم', 53: 'نم‌نم', 55: 'نم‌نم شدید', 56: 'باران یخ‌زده', 57: 'باران یخ‌زده',
  61: 'باران سبک', 63: 'بارانی', 65: 'باران شدید', 66: 'باران یخ‌زده', 67: 'باران یخ‌زده',
  71: 'برف سبک', 73: 'برفی', 75: 'برف شدید', 77: 'دانه‌های برف',
  80: 'رگبار باران', 81: 'رگبار باران', 82: 'رگبار شدید',
  85: 'رگبار برف', 86: 'رگبار برف شدید',
  95: 'رعدوبرق', 96: 'رعدوبرق و تگرگ', 99: 'رعدوبرق و تگرگ',
};

function getForecastDayCount(pDow) {
  return LOGIC.forecastDayCount(pDow) ?? 5;
}

/**
 * Daily icon key: distinguishes sun, partly, cloud, rain, snow, wind (never maps snow -> rain).
 */
function mapWmoToDailyIconKey(wmo, windMaxKmh = 0) {
  if (wmo === 0 || wmo === 1) return windMaxKmh >= 40 ? 'wind' : 'sun';
  if (wmo === 2) return windMaxKmh >= 45 ? 'wind' : 'partly';
  if (wmo === 71 || wmo === 73 || wmo === 75 || wmo === 77 || wmo === 85 || wmo === 86) return 'snow';
  if ((wmo >= 51 && wmo <= 67) || (wmo >= 80 && wmo <= 82) || (wmo >= 95 && wmo <= 99)) return 'rain';
  if (windMaxKmh >= 40) return 'wind';
  return 'cloud';
}

function describeWmoSimple(wmo) {
  return WMO_LABELS[wmo] || 'ابری';
}

async function fetchJsonWithTimeout(url, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function isTehranLocation(cityName, latitude, longitude) {
  const name = String(cityName || '');
  if (/تهران|tehran/i.test(name)) return true;
  const lat = Number(latitude);
  const lon = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lon)
    && Math.abs(lat - 35.6892) <= 0.35 && Math.abs(lon - 51.3890) <= 0.45;
}

/**
 * Fetches live official AQI reading from Tehran Air Quality Control Company (air.tehran.ir).
 * Returns null cleanly if unreachable or invalid so Open-Meteo remains fallback.
 */
async function fetchTehranOfficialAqi() {
  try {
    const raw = await fetchJsonWithTimeout('https://air.tehran.ir/DesktopModules/TehranWeather/Api/Weather/AQINow', 7000);
    const num = Number(typeof raw === 'object' && raw !== null ? raw.aqi ?? raw.AQI ?? raw.value : raw);
    if (Number.isFinite(num) && num >= 0 && num <= 500) {
      return Math.round(num);
    }
  } catch {}
  return null;
}

/**
 * Fetches raw meteorological & air-quality telemetry from Open-Meteo (and air.tehran.ir for Tehran AQI).
 * Visual state mapping is handled solely by LOGIC.derive() in main/renderer.
 */
async function fetchWeatherAndAqi(cityName, latitude, longitude) {
  const lat = Number(latitude).toFixed(4);
  const lon = Number(longitude).toFixed(4);
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,wind_gusts_10m,precipitation,cloud_cover,visibility,is_day&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=8`;
  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm10,dust`;
  const useTehranOfficial = isTehranLocation(cityName, latitude, longitude);

  const [forecast, aqi, tehranOfficialAqi] = await Promise.all([
    fetchJsonWithTimeout(forecastUrl, 12000),
    fetchJsonWithTimeout(aqiUrl, 9000).catch(() => null),
    useTehranOfficial ? fetchTehranOfficialAqi() : Promise.resolve(null),
  ]);

  const curAqi = aqi?.current;
  const openMeteoAqi = (typeof curAqi?.us_aqi === 'number' && Number.isFinite(curAqi.us_aqi)) ? Math.round(curAqi.us_aqi) : null;
  const usAqi = tehranOfficialAqi !== null ? tehranOfficialAqi : openMeteoAqi;
  const aqiSource = tehranOfficialAqi !== null
    ? 'شرکت کنترل کیفیت هوای تهران (air.tehran.ir)'
    : (openMeteoAqi !== null ? 'برآورد مدل Open-Meteo' : null);
  const pm10 = (typeof curAqi?.pm10 === 'number' && Number.isFinite(curAqi.pm10)) ? curAqi.pm10 : null;
  const dust = (typeof curAqi?.dust === 'number' && Number.isFinite(curAqi.dust)) ? curAqi.dust : null;

  const cur = forecast.current || {};
  const visMeters = typeof cur.visibility === 'number' && Number.isFinite(cur.visibility) ? cur.visibility : null;
  const visKm = visMeters !== null ? Math.round((visMeters / 1000) * 10) / 10 : null;

  const timezone = forecast.timezone || '';
  const utcOffsetHours = typeof forecast.utc_offset_seconds === 'number' ? forecast.utc_offset_seconds / 3600 : null;
  const clk = calendar.cityClock(timezone || undefined, new Date());
  const forDate = typeof cur.time === 'string' && cur.time.length >= 10 ? cur.time.slice(0, 10) : clk.isoDate;

  const hourlyRaw = [];
  const hTimes = forecast.hourly?.time || [];
  const hTemps = forecast.hourly?.temperature_2m || [];
  const hCodes = forecast.hourly?.weather_code || [];
  for (let i = 0; i < hTimes.length; i++) {
    const ts = hTimes[i];
    if (typeof ts !== 'string' || ts.length < 13) continue;
    hourlyRaw.push({
      date: ts.slice(0, 10),
      hour: parseInt(ts.slice(11, 13), 10),
      temp: typeof hTemps[i] === 'number' ? Math.round(hTemps[i]) : null,
      wmo: typeof hCodes[i] === 'number' ? hCodes[i] : 0,
    });
  }

  const dailyRaw = [];
  const dTimes = forecast.daily?.time || [];
  const dCodes = forecast.daily?.weather_code || [];
  const dMin = forecast.daily?.temperature_2m_min || [];
  const dMax = forecast.daily?.temperature_2m_max || [];
  const dPop = forecast.daily?.precipitation_probability_max || [];
  const dWind = forecast.daily?.wind_speed_10m_max || [];
  for (let i = 0; i < dTimes.length; i++) {
    if (typeof dTimes[i] !== 'string') continue;
    dailyRaw.push({
      date: dTimes[i],
      wmo: typeof dCodes[i] === 'number' ? dCodes[i] : 0,
      min: typeof dMin[i] === 'number' ? Math.round(dMin[i]) : null,
      max: typeof dMax[i] === 'number' ? Math.round(dMax[i]) : null,
      precipProb: typeof dPop[i] === 'number' ? Math.round(dPop[i]) : 0,
      windMax: typeof dWind[i] === 'number' ? Math.round(dWind[i]) : 0,
    });
  }

  return {
    cityName,
    timezone,
    utcOffsetHours,
    forDate,
    fetchedAt: Date.now(),
    current: {
      t: typeof cur.temperature_2m === 'number' ? Math.round(cur.temperature_2m * 10) / 10 : 0,
      wmo: typeof cur.weather_code === 'number' ? cur.weather_code : 0,
      w: typeof cur.wind_speed_10m === 'number' ? Math.round(cur.wind_speed_10m * 10) / 10 : 0,
      g: typeof cur.wind_gusts_10m === 'number' ? Math.round(cur.wind_gusts_10m * 10) / 10 : null,
      p: typeof cur.precipitation === 'number' ? Math.round(cur.precipitation * 10) / 10 : 0,
      cc: typeof cur.cloud_cover === 'number' ? Math.round(cur.cloud_cover) : null,
      vis: visKm,
      isDay: cur.is_day === 1,
    },
    aqi: { usAqi, source: aqiSource, pm10, dust },
    hourlyRaw,
    dailyRaw,
  };
}

/**
 * Slices cached raw hourly/daily arrays against the city's real current clock & weekendMode.
 */
function buildForecastView(wx, clock, weekendMode = 'thufri') {
  if (!wx) return { hourlyUntil18: [], upcomingDays: [], todayMin: 0, todayMax: 0 };

  const todayIso = clock.isoDate;
  const curHour = clock.hh;
  const hourlyUntil18 = [];
  for (const pt of (wx.hourlyRaw || [])) {
    if (pt.date !== todayIso) continue;
    if (pt.hour > curHour && pt.hour <= 18 && pt.temp !== null) {
      let pKind = '';
      if ([71, 73, 75, 77, 85, 86].includes(pt.wmo)) pKind = 'snow';
      else if (pt.wmo >= 51 && pt.wmo <= 99) pKind = 'rain';
      hourlyUntil18.push({ hour: pt.hour, temp: pt.temp, precipKind: pKind });
    }
  }

  const cityToday = clock.date;
  const pDowToday = clock.dow;
  const neededDays = LOGIC.forecastDayCount(pDowToday);
  let todayMin = Math.round(wx.current?.t ?? 0);
  let todayMax = Math.round(wx.current?.t ?? 0);
  const upcomingDays = [];

  for (const row of (wx.dailyRaw || [])) {
    if (row.min === null || row.max === null) continue;
    if (row.date === todayIso) {
      todayMin = row.min;
      todayMax = row.max;
      continue;
    }
    if (row.date > todayIso && upcomingDays.length < neededDays) {
      const [y, m, d] = row.date.split('-').map(Number);
      const dt = new Date(y, m - 1, d, 12);
      const info = calendar.getDateInfo(dt, cityToday, weekendMode);
      upcomingDays.push({
        offset: Math.round((dt - cityToday) / 86400000),
        letter: info.dayLetter,
        dayName: info.dayName,
        dateLabel: `${calendar.toPersianDigits(info.day)} ${info.monthName}`,
        min: row.min,
        max: row.max,
        precipProb: row.precipProb || 0,
        icon: mapWmoToDailyIconKey(row.wmo, row.windMax || 0),
        condLabel: describeWmoSimple(row.wmo),
        isWeekend: info.isWeekend,
        isOfficialHoliday: info.isOfficialHoliday && !info.isWeekend,
      });
    }
  }

  return { hourlyUntil18, upcomingDays, todayMin, todayMax };
}

async function searchCities(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=fa&format=json`;
  const data = await fetchJsonWithTimeout(url, 8000);
  return (data.results || []).map(item => ({
    name: item.name,
    subTitle: [item.admin1, item.country].filter(Boolean).join('، '),
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}

async function detectCityByIp() {
  try {
    const data = await fetchJsonWithTimeout('https://ipwho.is/', 7000);
    if (data && data.success !== false && typeof data.latitude === 'number') {
      return {
        name: data.city || 'موقعیت فعلی',
        subTitle: data.country || '',
        latitude: data.latitude,
        longitude: data.longitude,
      };
    }
  } catch {}
  return null;
}

module.exports = {
  PRESET_CITIES,
  getForecastDayCount,
  mapWmoToDailyIconKey,
  describeWmoSimple,
  fetchWeatherAndAqi,
  buildForecastView,
  searchCities,
  detectCityByIp,
};
