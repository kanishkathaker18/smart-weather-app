import React from 'react';
import { WeatherIcon } from './WeatherIcon';

function formatHour(isoTime, index) {
  if (index === 0) return 'Now';
  const hourPart = String(isoTime).slice(11, 13);
  const hour = Number(hourPart);
  if (!Number.isFinite(hour)) return isoTime;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12} ${suffix}`;
}

export function HourlyChart({ hourly = [], unitSymbol = '°C' }) {
  if (!hourly.length) return null;

  const temps = hourly.map((h) => h.temp).filter((t) => Number.isFinite(t));
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const span = Math.max(maxT - minT, 1);

  const svgWidth = Math.max(hourly.length * 64, 720);
  const svgHeight = 68;
  const padX = 32;
  const padY = 14;

  const points = hourly.map((item, idx) => {
    const x = padX + (idx / Math.max(hourly.length - 1, 1)) * (svgWidth - padX * 2);
    const y = padY + (1 - (item.temp - minT) / span) * (svgHeight - padY * 2);
    return { x, y, temp: item.temp };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${svgHeight} L ${points[0].x.toFixed(
    1
  )} ${svgHeight} Z`;

  return (
    <section className="glass-card hourly-card">
      <div className="card-header">
        <h2>24-Hour Forecast</h2>
        <span className="card-subtitle">Hourly temperature curve &amp; precipitation chance</span>
      </div>

      <div className="hourly-scroll">
        <div className="hourly-track" style={{ minWidth: `${svgWidth}px` }}>
          <svg
            className="hourly-sparkline"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(125, 211, 252, 0.42)" />
                <stop offset="100%" stopColor="rgba(125, 211, 252, 0.0)" />
              </linearGradient>
            </defs>
            <path d={areaPath} fill="url(#tempAreaGrad)" />
            <path d={linePath} fill="none" stroke="#7DD3FC" strokeWidth="2.5" strokeLinecap="round" />
            {points.map((pt, i) => (
              <circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r={i === 0 ? 4.5 : 2.8}
                fill={i === 0 ? '#FDE047' : '#BAE6FD'}
              />
            ))}
          </svg>

          <div className="hourly-items">
            {hourly.map((hour, idx) => (
              <div key={hour.time} className={`hourly-item ${idx === 0 ? 'is-now' : ''}`}>
                <span className="hourly-time">{formatHour(hour.time, idx)}</span>
                <WeatherIcon icon={hour.icon} isDay={hour.isDay} size={32} />
                <span className="hourly-temp">
                  {Math.round(hour.temp)}
                  {unitSymbol.replace(/[CF]/, '')}
                </span>
                <span className="hourly-precip">
                  {hour.precipProbability > 0 ? `💧 ${hour.precipProbability}%` : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
