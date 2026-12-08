import React from 'react';
import { WeatherIcon } from './WeatherIcon';

function formatDayName(dateStr, index) {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
}

export function DailyForecast({ daily = [] }) {
  if (!daily.length) return null;

  const globalMin = Math.min(...daily.map((d) => d.tempMin));
  const globalMax = Math.max(...daily.map((d) => d.tempMax));
  const totalSpan = Math.max(globalMax - globalMin, 1);

  return (
    <section className="glass-card daily-card">
      <div className="card-header">
        <h2>7-Day Outlook</h2>
        <span className="card-subtitle">Daily high &amp; low range</span>
      </div>

      <div className="daily-list">
        {daily.map((day, idx) => {
          const leftPct = ((day.tempMin - globalMin) / totalSpan) * 100;
          const widthPct = Math.max(((day.tempMax - day.tempMin) / totalSpan) * 100, 8);

          return (
            <div key={day.date} className="daily-row">
              <div className="daily-day">
                <span className="day-name">{formatDayName(day.date, idx)}</span>
                <span className="day-cond">{day.label}</span>
              </div>

              <div className="daily-icon-col">
                <WeatherIcon icon={day.icon} isDay size={30} />
                {day.precipProbabilityMax > 10 && (
                  <span className="daily-rain">{day.precipProbabilityMax}%</span>
                )}
              </div>

              <div className="daily-range-wrap">
                <span className="temp-low">{Math.round(day.tempMin)}°</span>
                <div className="range-track">
                  <div
                    className="range-fill"
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                    }}
                  />
                </div>
                <span className="temp-high">{Math.round(day.tempMax)}°</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
