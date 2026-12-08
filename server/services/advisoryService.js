function toCelsius(temp, unitKey) {
  if (temp == null) return null;
  return unitKey === 'fahrenheit' ? ((temp - 32) * 5) / 9 : temp;
}

function toKmh(speed, windUnitKey) {
  if (speed == null) return 0;
  return windUnitKey === 'mph' ? speed * 1.60934 : speed;
}

function formatHourShort(isoTime) {
  if (!isoTime) return '';
  const hour = Number(String(isoTime).slice(11, 13));
  if (!Number.isFinite(hour)) return '';
  const suffix = hour >= 12 ? 'PM' : 'AM';
  return `${hour % 12 || 12} ${suffix}`;
}

/**
 * Generates real-time actionable weather, health, and commute advisories.
 */
export function buildAdvisories({ current, hourly = [], airQuality, units }) {
  const advisories = [];
  const unitKey = units?.unitKey || 'celsius';
  const windUnitKey = units?.windUnitKey || 'kmh';

  const feelsC = toCelsius(current.apparentTemperature ?? current.temperature, unitKey);
  const gustsKmh = toKmh(current.windGusts ?? current.windSpeed, windUnitKey);

  // 1. Rain / Thunderstorm lookahead (next 12 hours)
  const next12 = hourly.slice(0, 12);
  const stormHour = next12.find((h) => h.code >= 95);
  const rainHour = next12.find((h) => h.precipProbability >= 45 || h.precipitation >= 0.4);

  if (stormHour) {
    advisories.push({
      id: 'storm',
      severity: 'danger',
      category: 'storm',
      title: `Thunderstorm risk around ${formatHourShort(stormHour.time)}`,
      detail: 'Lightning and heavy showers expected. Plan indoor shelter and avoid open areas.',
      action: 'Stay indoors / delay travel',
    });
  } else if (rainHour) {
    const isNow = rainHour.time === next12[0]?.time;
    advisories.push({
      id: 'rain',
      severity: rainHour.precipProbability >= 70 ? 'warning' : 'info',
      category: 'rain',
      title: isNow
        ? `Rain likely right now (${rainHour.precipProbability}%)`
        : `Rain expected around ${formatHourShort(rainHour.time)} (${rainHour.precipProbability}%)`,
      detail: 'Wet roads and intermittent showers ahead in the next 12 hours.',
      action: 'Carry an umbrella',
    });
  }

  // 2. Air Quality Alert
  if (airQuality?.usAqi != null && airQuality.usAqi > 100) {
    const severe = airQuality.usAqi > 150;
    advisories.push({
      id: 'aqi',
      severity: severe ? 'danger' : 'warning',
      category: 'aqi',
      title: `Air Quality is ${airQuality.label} (US AQI ${airQuality.usAqi})`,
      detail: `PM2.5 is ${airQuality.pm25 ?? '—'} µg/m³. Prolonged outdoor exertion can irritate airways.`,
      action: severe ? 'Wear N95 mask / stay indoors' : 'Limit intense outdoor cardio',
    });
  }

  // 3. Extreme Heat or Cold Stress
  if (feelsC != null && feelsC >= 35) {
    const extreme = feelsC >= 40;
    advisories.push({
      id: 'heat',
      severity: extreme ? 'danger' : 'warning',
      category: 'heat',
      title: `High Heat Stress (Feels like ${Math.round(current.apparentTemperature)}${units.temperature})`,
      detail: 'Rapid dehydration risk during midday hours.',
      action: 'Hydrate frequently & seek shade',
    });
  } else if (feelsC != null && feelsC <= 5) {
    const freezing = feelsC <= 0;
    advisories.push({
      id: 'cold',
      severity: freezing ? 'warning' : 'info',
      category: 'cold',
      title: `Cold Exposure (Feels like ${Math.round(current.apparentTemperature)}${units.temperature})`,
      detail: freezing ? 'Sub-zero wind chill and possible frost.' : 'Chilly conditions outdoors.',
      action: freezing ? 'Wear thermal layers & gloves' : 'Wear a warm jacket',
    });
  }

  // 4. High UV Alert
  if ((current.uvIndex ?? 0) >= 6 && current.isDay) {
    const veryHigh = current.uvIndex >= 8;
    advisories.push({
      id: 'uv',
      severity: veryHigh ? 'warning' : 'info',
      category: 'uv',
      title: `${current.uvCategory} UV Index (${Math.round(current.uvIndex * 10) / 10})`,
      detail: 'Unprotected skin can burn quickly in direct sunlight.',
      action: 'Use SPF 30+ & sunglasses',
    });
  }

  // 5. High Wind Gusts
  if (gustsKmh >= 45) {
    advisories.push({
      id: 'wind',
      severity: gustsKmh >= 65 ? 'danger' : 'warning',
      category: 'wind',
      title: `Strong Wind Gusts (${Math.round(current.windGusts)} ${units.wind})`,
      detail: 'Crosswinds may affect two-wheelers and loose outdoor items.',
      action: 'Drive carefully in open areas',
    });
  }

  // 6. Low Visibility / Fog
  if (current.visibilityKm != null && current.visibilityKm <= 2.5) {
    advisories.push({
      id: 'visibility',
      severity: current.visibilityKm <= 1 ? 'danger' : 'warning',
      category: 'visibility',
      title: `Low Visibility (${current.visibilityKm} km)`,
      detail: 'Fog or haze is reducing road visibility.',
      action: 'Use fog lights & slow down',
    });
  }

  // 7. Pollen Alert (when available)
  if (airQuality?.pollenPeak != null && airQuality.pollenPeak >= 50) {
    advisories.push({
      id: 'pollen',
      severity: 'info',
      category: 'pollen',
      title: `Elevated Pollen (${airQuality.pollenDominant || 'Mixed'})`,
      detail: 'Allergy-sensitive individuals may notice symptoms outdoors.',
      action: 'Keep allergy relief handy',
    });
  }

  if (advisories.length === 0) {
    advisories.push({
      id: 'all-clear',
      severity: 'good',
      category: 'clear',
      title: 'Comfortable conditions right now',
      detail: 'No major weather, wind, UV, or air quality hazards detected.',
      action: 'Great time to head outside',
    });
  }

  return advisories;
}

/**
 * Scores the next 16 hours to recommend best time windows for key daily activities.
 */
export function buildActivityWindows({ hourly = [], airQuality, units }) {
  const unitKey = units?.unitKey || 'celsius';
  const windUnitKey = units?.windUnitKey || 'kmh';
  const windowHours = hourly.slice(0, 16);
  if (windowHours.length === 0) return [];

  const aqi = airQuality?.usAqi ?? 50;

  function scoreHour(h, mode) {
    const tempC = toCelsius(h.temp, unitKey) ?? 22;
    const windKmh = toKmh(h.windSpeed, windUnitKey);
    const rain = h.precipProbability ?? 0;

    let score = 100;
    score -= rain * 0.9;
    if (h.code >= 95) score -= 50;

    if (mode === 'run') {
      // Ideal running temp: 12-24°C, clean AQI, low UV
      score -= Math.abs(tempC - 18) * 2.2;
      if (aqi > 100) score -= (aqi - 100) * 0.45;
      if ((h.uvIndex ?? 0) > 6) score -= (h.uvIndex - 6) * 4;
      if (windKmh > 28) score -= (windKmh - 28) * 0.8;
    } else if (mode === 'commute') {
      // Ideal commute: dry, low wind, good visibility
      if (windKmh > 35) score -= (windKmh - 35) * 1.1;
      if (h.visibility != null && h.visibility < 2500) score -= 35;
      if (tempC > 38 || tempC < 2) score -= 12;
    } else if (mode === 'outdoor') {
      // Ideal outdoor plans / laundry drying: dry, mild, daytime preferred
      score -= Math.abs(tempC - 23) * 1.5;
      if (rain > 25) score -= 20;
      if (!h.isDay) score -= 12;
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  const modes = [
    { id: 'run', label: 'Outdoor Run & Fitness', icon: 'run' },
    { id: 'commute', label: 'Commute & Two-Wheeler', icon: 'commute' },
    { id: 'outdoor', label: 'Outdoor Plans & Events', icon: 'outdoor' },
  ];

  return modes.map((mode) => {
    const scored = windowHours.map((h) => ({
      time: h.time,
      score: scoreHour(h, mode.id),
      precipProbability: h.precipProbability ?? 0,
      temp: h.temp,
    }));

    let best = scored[0];
    for (const item of scored) {
      if (item.score > best.score) best = item;
    }

    const rating = best.score >= 78 ? 'Great' : best.score >= 52 ? 'Fair' : 'Caution';
    const bestLabel = best.time === windowHours[0].time ? 'Right now' : `Around ${formatHourShort(best.time)}`;

    return {
      ...mode,
      bestTime: bestLabel,
      score: best.score,
      rating,
      precipAtBest: best.precipProbability,
      tempAtBest: Math.round(best.temp),
    };
  });
}

/**
 * Generates a practical outfit & carry tip.
 */
export function buildClothingTip({ current, hourly = [], units }) {
  const unitKey = units?.unitKey || 'celsius';
  const feelsC = toCelsius(current.apparentTemperature ?? current.temperature, unitKey) ?? 22;
  const rainAhead = hourly.slice(0, 12).some((h) => (h.precipProbability ?? 0) >= 45);

  let outfit;
  if (feelsC >= 30) {
    outfit = 'Light, breathable cotton & sunglasses';
  } else if (feelsC >= 20) {
    outfit = 'Comfortable casual wear (t-shirt / light shirt)';
  } else if (feelsC >= 12) {
    outfit = 'Light jacket or hoodie for cool breeze';
  } else if (feelsC >= 4) {
    outfit = 'Warm coat or layered sweater';
  } else {
    outfit = 'Heavy winter jacket, scarf & gloves';
  }

  const extras = [];
  if (rainAhead) extras.push('umbrella or raincoat');
  if ((current.uvIndex ?? 0) >= 5 && current.isDay) extras.push('sunscreen');
  if (extras.length > 0) {
    return `${outfit} + ${extras.join(' & ')}`;
  }
  return outfit;
}
