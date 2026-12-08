import React from 'react';

function formatClock(isoStr) {
  if (!isoStr) return '—';
  const match = String(isoStr).match(/T(\d{2}):(\d{2})/);
  if (!match) return isoStr;
  let h = Number(match[1]);
  const m = match[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
}

export function MetricsGrid({ current, airQuality, units }) {
  if (!current) return null;

  const aqiPct = airQuality?.usAqi != null ? Math.min((airQuality.usAqi / 300) * 100, 100) : 0;
  const uvPct = Math.min(((current.uvIndex || 0) / 11) * 100, 100);

  return (
    <section className="metrics-grid">
      <div className="glass-card metric-card">
        <span className="metric-label">Air Quality (US AQI)</span>
        <div className="metric-main-row">
          <strong className="metric-value">{airQuality?.usAqi ?? 'N/A'}</strong>
          <span className={`aqi-badge aqi-${airQuality?.level || 'unknown'}`}>
            {airQuality?.label || 'Unavailable'}
          </span>
        </div>
        <div className="meter-track aqi-gradient">
          <div className="meter-thumb" style={{ left: `${aqiPct}%` }} />
        </div>
        <div className="metric-meta-row">
          <span>PM2.5: {airQuality?.pm25 != null ? `${airQuality.pm25} µg/m³` : '—'}</span>
          <span>
            {airQuality?.pollenPeak != null
              ? `Pollen (${airQuality.pollenDominant}): ${airQuality.pollenPeak}`
              : `PM10: ${airQuality?.pm10 != null ? `${airQuality.pm10} µg/m³` : '—'}`}
          </span>
        </div>
      </div>

      <div className="glass-card metric-card">
        <span className="metric-label">Wind &amp; Gusts</span>
        <div className="metric-main-row">
          <strong className="metric-value">
            {Math.round(current.windSpeed)} <small>{units.wind}</small>
          </strong>
          <div className="compass-badge" title={`Wind direction: ${current.windDirection}°`}>
            <span
              className="compass-arrow"
              style={{ transform: `rotate(${current.windDirection || 0}deg)` }}
            >
              ↑
            </span>
            <span>{current.windCompass}</span>
          </div>
        </div>
        <div className="metric-meta-row">
          <span>Gusts up to {Math.round(current.windGusts)} {units.wind}</span>
          <span>{current.windDirection}°</span>
        </div>
      </div>

      <div className="glass-card metric-card">
        <span className="metric-label">UV Index</span>
        <div className="metric-main-row">
          <strong className="metric-value">{Math.round((current.uvIndex || 0) * 10) / 10}</strong>
          <span className="metric-pill">{current.uvCategory}</span>
        </div>
        <div className="meter-track uv-gradient">
          <div className="meter-thumb" style={{ left: `${uvPct}%` }} />
        </div>
        <div className="metric-meta-row">
          <span>Peak UV intensity today</span>
        </div>
      </div>

      <div className="glass-card metric-card">
        <span className="metric-label">Humidity &amp; Dew Point</span>
        <div className="metric-main-row">
          <strong className="metric-value">{current.humidity}%</strong>
          <span className="metric-pill">
            Dew {current.dewPoint != null ? `${Math.round(current.dewPoint)}${units.temperature}` : '—'}
          </span>
        </div>
        <div className="meter-track">
          <div className="meter-fill-blue" style={{ width: `${Math.min(current.humidity || 0, 100)}%` }} />
        </div>
        <div className="metric-meta-row">
          <span>Cloud cover: {current.cloudCover}%</span>
          <span>Precip: {current.precipitation} mm</span>
        </div>
      </div>

      <div className="glass-card metric-card">
        <span className="metric-label">Pressure &amp; Visibility</span>
        <div className="metric-main-row">
          <strong className="metric-value">
            {current.pressure != null ? Math.round(current.pressure) : '—'} <small>hPa</small>
          </strong>
          <span className="metric-pill">
            Vis {current.visibilityKm != null ? `${current.visibilityKm} km` : '—'}
          </span>
        </div>
        <div className="metric-meta-row">
          <span>Sea-level atmospheric pressure</span>
        </div>
      </div>

      <div className="glass-card metric-card">
        <span className="metric-label">Sun Schedule</span>
        <div className="sun-schedule">
          <div className="sun-point">
            <span className="sun-tag">Sunrise</span>
            <strong>{formatClock(current.sunrise)}</strong>
          </div>
          <div className="sun-arc" aria-hidden="true">
            <div className="sun-arc-dot" />
          </div>
          <div className="sun-point right">
            <span className="sun-tag">Sunset</span>
            <strong>{formatClock(current.sunset)}</strong>
          </div>
        </div>
        <div className="metric-meta-row">
          <span>{current.isDay ? 'Daylight phase active' : 'Nighttime phase active'}</span>
        </div>
      </div>
    </section>
  );
}
