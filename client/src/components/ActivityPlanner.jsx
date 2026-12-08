import React from 'react';

export function ActivityPlanner({ windows = [], unitSymbol = '°C' }) {
  if (!windows.length) return null;

  return (
    <section className="glass-card planner-card">
      <div className="card-header">
        <h2>Best Time Windows (Next 16h)</h2>
        <span className="card-subtitle">Scored by rain, temperature, wind &amp; air quality</span>
      </div>

      <div className="planner-grid">
        {windows.map((item) => (
          <div key={item.id} className="planner-item">
            <div className="planner-top">
              <span className="planner-label">{item.label}</span>
              <span className={`planner-rating rating-${item.rating.toLowerCase()}`}>
                {item.rating} · {item.score}/100
              </span>
            </div>

            <div className="planner-best">
              <strong>{item.bestTime}</strong>
              <span>
                {item.tempAtBest}
                {unitSymbol} · Rain {item.precipAtBest}%
              </span>
            </div>

            <div className="planner-bar-track">
              <div
                className={`planner-bar-fill rating-${item.rating.toLowerCase()}`}
                style={{ width: `${item.score}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
