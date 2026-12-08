import { buildActivityWindows, buildAdvisories, buildClothingTip } from './advisoryService.js';

const CACHE_TTL_WEATHER_MS = 5 * 60 * 1000;
const CACHE_TTL_GEO_MS = 15 * 60 * 1000;

const cache = new Map();

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data, ttlMs) {
  if (cache.size > 250) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

async function fetchJson(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`Upstream API responded with ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

const WMO_MAP = {
  0: { label: 'Clear Sky', icon: 'clear', theme: 'clear' },
  1: { label: 'Mainly Clear', icon: 'mostly-clear', theme: 'clear' },
  2: { label: 'Partly Cloudy', icon: 'partly-cloudy', theme: 'cloudy' },
  3: { label: 'Overcast', icon: 'overcast', theme: 'overcast' },
  45: { label: 'Foggy', icon: 'fog', theme: 'fog' },
  48: { label: 'Rime Fog', icon: 'fog', theme: 'fog' },
  51: { label: 'Light Drizzle', icon: 'drizzle', theme: 'rain' },
  53: { label: 'Moderate Drizzle', icon: 'drizzle', theme: 'rain' },
  55: { label: 'Dense Drizzle', icon: 'rain', theme: 'rain' },
  56: { label: 'Freezing Drizzle', icon: 'sleet', theme: 'snow' },
  57: { label: 'Heavy Freezing Drizzle', icon: 'sleet', theme: 'snow' },
  61: { label: 'Light Rain', icon: 'rain', theme: 'rain' },
  63: { label: 'Moderate Rain', icon: 'rain', theme: 'rain' },
  65: { label: 'Heavy Rain', icon: 'heavy-rain', theme: 'rain' },
  66: { label: 'Freezing Rain', icon: 'sleet', theme: 'snow' },
  67: { label: 'Heavy Freezing Rain', icon: 'sleet', theme: 'snow' },
  71: { label: 'Light Snow', icon: 'snow', theme: 'snow' },
  73: { label: 'Moderate Snow', icon: 'snow', theme: 'snow' },
  75: { label: 'Heavy Snow', icon: 'heavy-snow', theme: 'snow' },
  77: { label: 'Snow Grains', icon: 'snow', theme: 'snow' },
  80: { label: 'Rain Showers', icon: 'showers', theme: 'rain' },
  81: { label: 'Moderate Showers', icon: 'showers', theme: 'rain' },
  82: { label: 'Violent Showers', icon: 'heavy-rain', theme: 'rain' },
  85: { label: 'Snow Showers', icon: 'snow', theme: 'snow' },
  86: { label: 'Heavy Snow Showers', icon: 'heavy-snow', theme: 'snow' },
  95: { label: 'Thunderstorm', icon: 'thunderstorm', theme: 'storm' },
  96: { label: 'Thunderstorm & Hail', icon: 'thunderstorm', theme: 'storm' },
  99: { label: 'Severe Thunderstorm', icon: 'thunderstorm', theme: 'storm' },
};

export function describeWeatherCode(code, isDay = 1) {
  const info = WMO_MAP[code] || { label: 'Variable', icon: 'partly-cloudy', theme: 'cloudy' };
  return {
    code,
    label: info.label,
    icon: info.icon,
    theme: isDay ? info.theme : `${info.theme}-night`,
  };
}

function getAqiCategory(aqi) {
  if (aqi == null) return { label: 'Unavailable', level: 'unknown' };
  if (aqi <= 50) return { label: 'Good', level: 'good' };
  if (aqi <= 100) return { label: 'Moderate', level: 'moderate' };
  if (aqi <= 150) return { label: 'Sensitive Groups', level: 'sensitive' };
  if (aqi <= 200) return { label: 'Unhealthy', level: 'unhealthy' };
  if (aqi <= 300) return { label: 'Very Unhealthy', level: 'very-unhealthy' };
  return { label: 'Hazardous', level: 'hazardous' };
}

function getUvCategory(uv) {
  if (uv == null) return 'Low';
  if (uv < 3) return 'Low';
  if (uv < 6) return 'Moderate';
  if (uv < 8) return 'High';
  if (uv < 11) return 'Very High';
  return 'Extreme';
}

function computeDewPoint(tempC, humidity) {
  if (tempC == null || humidity == null || humidity <= 0) return null;
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * tempC) / (b + tempC) + Math.log(humidity / 100);
  return Math.round(((b * alpha) / (a - alpha)) * 10) / 10;
}

function compassDirection(degrees) {
  if (degrees == null) return 'N';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(degrees / 22.5) % 16];
}

export async function searchCities(query) {
  const cleaned = String(query || '').trim();
  if (cleaned.length < 2) return [];

  const cacheKey = `geo:${cleaned.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    cleaned
  )}&count=8&language=en&format=json`;
  const data = await fetchJson(url);

  const results = (data.results || []).map((item) => ({
    id: `${item.id || `${item.latitude},${item.longitude}`}`,
    name: item.name,
    admin1: item.admin1 || '',
    country: item.country || '',
    countryCode: item.country_code || '',
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone || 'auto',
    population: item.population || 0,
  }));

  setCached(cacheKey, results, CACHE_TTL_GEO_MS);
  return results;
}

export async function reverseGeocode(lat, lon) {
  const latitude = Number(lat);
  const longitude = Number(lon);
  const cacheKey = `rev:${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
    const data = await fetchJson(url, 6000);
    const result = {
      name: data.city || data.locality || data.principalSubdivision || 'Current Location',
      admin1: data.principalSubdivision || '',
      country: data.countryName || '',
      latitude,
      longitude,
    };
    setCached(cacheKey, result, CACHE_TTL_GEO_MS);
    return result;
  } catch {
    return {
      name: 'Current Location',
      admin1: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
      country: '',
      latitude,
      longitude,
    };
  }
}

export async function getWeatherBundle({
  latitude,
  longitude,
  name,
  admin1 = '',
  country = '',
  unit = 'celsius',
  windUnit = 'kmh',
  forceRefresh = false,
}) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  const tempUnitParam = unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
  const windUnitParam = windUnit === 'mph' ? 'mph' : 'kmh';

  const cacheKey = `weather:${lat.toFixed(3)},${lon.toFixed(3)}:${tempUnitParam}:${windUnitParam}`;
  if (!forceRefresh) {
    const cached = getCached(cacheKey);
    if (cached) {
      return {
        ...cached,
        location: {
          ...cached.location,
          name: name || cached.location.name,
          admin1: admin1 || cached.location.admin1,
          country: country || cached.location.country,
        },
        cached: true,
      };
    }
  }

  const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
  forecastUrl.searchParams.set('latitude', String(lat));
  forecastUrl.searchParams.set('longitude', String(lon));
  forecastUrl.searchParams.set(
    'current',
    [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'pressure_msl',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(',')
  );
  forecastUrl.searchParams.set(
    'hourly',
    [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'visibility',
      'wind_speed_10m',
      'uv_index',
      'is_day',
    ].join(',')
  );
  forecastUrl.searchParams.set(
    'daily',
    [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
    ].join(',')
  );
  forecastUrl.searchParams.set('timezone', 'auto');
  forecastUrl.searchParams.set('forecast_days', '7');
  forecastUrl.searchParams.set('temperature_unit', tempUnitParam);
  forecastUrl.searchParams.set('wind_speed_unit', windUnitParam);

  const aqiUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  aqiUrl.searchParams.set('latitude', String(lat));
  aqiUrl.searchParams.set('longitude', String(lon));
  aqiUrl.searchParams.set(
    'current',
    'us_aqi,european_aqi,pm10,pm2_5,ozone,nitrogen_dioxide,alder_pollen,birch_pollen,grass_pollen,ragweed_pollen'
  );
  aqiUrl.searchParams.set('timezone', 'auto');

  const [forecast, airQuality] = await Promise.all([
    fetchJson(forecastUrl.toString()),
    fetchJson(aqiUrl.toString()).catch(() => null),
  ]);

  const current = forecast.current || {};
  const hourly = forecast.hourly || {};
  const daily = forecast.daily || {};

  // Match the current local hour index in the hourly series
  const currentHourPrefix = String(current.time || '').slice(0, 13);
  let startIndex = (hourly.time || []).findIndex((t) => t.startsWith(currentHourPrefix));
  if (startIndex < 0) startIndex = 0;

  const next24Hours = (hourly.time || []).slice(startIndex, startIndex + 24).map((time, idx) => {
    const i = startIndex + idx;
    const isDay = hourly.is_day?.[i] ?? 1;
    const meta = describeWeatherCode(hourly.weather_code?.[i], isDay);
    return {
      time,
      temp: hourly.temperature_2m?.[i],
      precipProbability: hourly.precipitation_probability?.[i] ?? 0,
      precipitation: hourly.precipitation?.[i] ?? 0,
      windSpeed: hourly.wind_speed_10m?.[i] ?? 0,
      uvIndex: hourly.uv_index?.[i] ?? 0,
      visibility: hourly.visibility?.[i] ?? null,
      isDay: Boolean(isDay),
      ...meta,
    };
  });

  const dailyForecast = (daily.time || []).map((date, i) => {
    const meta = describeWeatherCode(daily.weather_code?.[i], 1);
    return {
      date,
      tempMax: daily.temperature_2m_max?.[i],
      tempMin: daily.temperature_2m_min?.[i],
      sunrise: daily.sunrise?.[i],
      sunset: daily.sunset?.[i],
      uvIndexMax: daily.uv_index_max?.[i] ?? 0,
      precipitationSum: daily.precipitation_sum?.[i] ?? 0,
      precipProbabilityMax: daily.precipitation_probability_max?.[i] ?? 0,
      windSpeedMax: daily.wind_speed_10m_max?.[i] ?? 0,
      ...meta,
    };
  });

  const currentTempC =
    tempUnitParam === 'fahrenheit' ? ((current.temperature_2m - 32) * 5) / 9 : current.temperature_2m;
  const dewPointC = computeDewPoint(currentTempC, current.relative_humidity_2m);
  const dewPoint =
    dewPointC == null
      ? null
      : tempUnitParam === 'fahrenheit'
      ? Math.round(((dewPointC * 9) / 5 + 32) * 10) / 10
      : dewPointC;

  const currentVisibilityMeters = hourly.visibility?.[startIndex] ?? null;
  const currentUv = hourly.uv_index?.[startIndex] ?? dailyForecast[0]?.uvIndexMax ?? 0;
  const currentMeta = describeWeatherCode(current.weather_code, current.is_day);
  const aqiCurrent = airQuality?.current || null;

  let pollenPeak = null;
  let pollenDominant = null;
  if (aqiCurrent) {
    const pollenEntries = [
      ['Grass', aqiCurrent.grass_pollen],
      ['Birch', aqiCurrent.birch_pollen],
      ['Alder', aqiCurrent.alder_pollen],
      ['Ragweed', aqiCurrent.ragweed_pollen],
    ].filter(([, val]) => Number.isFinite(val));
    if (pollenEntries.length > 0) {
      pollenEntries.sort((a, b) => b[1] - a[1]);
      pollenDominant = pollenEntries[0][0];
      pollenPeak = Math.round(pollenEntries[0][1] * 10) / 10;
    }
  }

  const unitsObj = {
    temperature: tempUnitParam === 'fahrenheit' ? '°F' : '°C',
    wind: windUnitParam === 'mph' ? 'mph' : 'km/h',
    unitKey: tempUnitParam,
    windUnitKey: windUnitParam,
  };

  const currentObj = {
    time: current.time,
    temperature: current.temperature_2m,
    apparentTemperature: current.apparent_temperature,
    humidity: current.relative_humidity_2m,
    dewPoint,
    isDay: Boolean(current.is_day),
    precipitation: current.precipitation ?? 0,
    cloudCover: current.cloud_cover ?? 0,
    pressure: current.pressure_msl ?? null,
    windSpeed: current.wind_speed_10m ?? 0,
    windGusts: current.wind_gusts_10m ?? 0,
    windDirection: current.wind_direction_10m ?? 0,
    windCompass: compassDirection(current.wind_direction_10m),
    visibilityKm: currentVisibilityMeters != null ? Math.round((currentVisibilityMeters / 1000) * 10) / 10 : null,
    uvIndex: currentUv,
    uvCategory: getUvCategory(currentUv),
    high: dailyForecast[0]?.tempMax ?? current.temperature_2m,
    low: dailyForecast[0]?.tempMin ?? current.temperature_2m,
    sunrise: dailyForecast[0]?.sunrise ?? null,
    sunset: dailyForecast[0]?.sunset ?? null,
    ...currentMeta,
  };

  const airQualityObj = aqiCurrent
    ? {
        usAqi: aqiCurrent.us_aqi ?? null,
        europeanAqi: aqiCurrent.european_aqi ?? null,
        pm25: aqiCurrent.pm2_5 ?? null,
        pm10: aqiCurrent.pm10 ?? null,
        ozone: aqiCurrent.ozone ?? null,
        no2: aqiCurrent.nitrogen_dioxide ?? null,
        pollenPeak,
        pollenDominant,
        ...getAqiCategory(aqiCurrent.us_aqi),
      }
    : null;

  const advisories = buildAdvisories({
    current: currentObj,
    hourly: next24Hours,
    airQuality: airQualityObj,
    units: unitsObj,
  });
  const activityWindows = buildActivityWindows({
    hourly: next24Hours,
    airQuality: airQualityObj,
    units: unitsObj,
  });
  const clothingTip = buildClothingTip({
    current: currentObj,
    hourly: next24Hours,
    units: unitsObj,
  });

  const bundle = {
    location: {
      name: name || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
      admin1,
      country,
      latitude: forecast.latitude ?? lat,
      longitude: forecast.longitude ?? lon,
      timezone: forecast.timezone || 'UTC',
      timezoneAbbreviation: forecast.timezone_abbreviation || '',
      elevation: forecast.elevation ?? null,
    },
    units: unitsObj,
    current: currentObj,
    airQuality: airQualityObj,
    advisories,
    activityWindows,
    clothingTip,
    hourly: next24Hours,
    daily: dailyForecast,
    fetchedAt: new Date().toISOString(),
    cached: false,
  };

  setCached(cacheKey, bundle, CACHE_TTL_WEATHER_MS);
  return bundle;
}
