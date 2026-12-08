import React, { useMemo, useState } from 'react';
import { WeatherIcon } from './WeatherIcon';

export function CityComparison({ locations = [], onSelectCity }) {
  const [selectedIds, setSelectedIds] = useState([]);

  const activeCities = useMemo(() => {
    const withSummary = locations.filter((l) => l.weatherSummary);
    if (selectedIds.length > 0) {
      const picked = withSummary.filter((l) => selectedIds.includes(l._id));
      if (picked.length > 0) return picked;
    }
    return withSummary.slice(0, 3);
  }, [locations, selectedIds]);

  function toggleCity(id) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  return (
    <section className="glass-card compare-card">
      <div className="card-header">
        <div>
          <h2>Compare Saved Cities</h2>
          <span className="card-subtitle">Pick up to 3 cities for side-by-side travel &amp; weather comparison</span>
        </div>
      </div>

      {locations.length < 2 ? (
        <p className="alerts-empty">
          Save at least 2 cities to your watchlist to compare them side by side.
        </p>
      ) : (
        <>
          <div className="compare-picker">
            {locations.map((loc) => {
              const isSelected = activeCities.some((c) => c._id === loc._id);
              return (
                <button
                  key={loc._id}
                  type="button"
                  className={`compare-chip ${isSelected ? 'active' : ''}`}
                  onClick={() => toggleCity(loc._id)}
                >
                  {loc.name}
                </button>
              );
            })}
          </div>

          <div className="compare-grid">
            {activeCities.map((city) => {
              const s = city.weatherSummary;
              return (
                <article key={city._id} className="compare-col">
                  <div className="compare-col-head">
                    <div>
                      <h3>{city.name}</h3>
                      <span>{[city.admin1, city.country].filter(Boolean).join(', ')}</span>
                    </div>
                    <WeatherIcon icon={s.icon} isDay={s.isDay} size={42} />
                  </div>

                  <div className="compare-big-temp">
                    <strong>
                      {Math.round(s.temperature)}
                      {s.unitSymbol}
                    </strong>
                    <span>{s.label}</span>
                  </div>

                  <dl className="compare-metrics">
                    <div>
                      <dt>Feels Like</dt>
                      <dd>
                        {Math.round(s.apparentTemperature ?? s.temperature)}
                        {s.unitSymbol}
                      </dd>
                    </div>
                    <div>
                      <dt>High / Low</dt>
                      <dd>
                        {Math.round(s.high)}° / {Math.round(s.low)}°
                      </dd>
                    </div>
                    <div>
                      <dt>12h Rain Risk</dt>
                      <dd>{s.maxRainProb12h ?? 0}%</dd>
                    </div>
                    <div>
                      <dt>US AQI</dt>
                      <dd>
                        {s.usAqi ?? 'N/A'} {s.aqiLabel ? `(${s.aqiLabel})` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt>Wind</dt>
                      <dd>
                        {Math.round(s.windSpeed ?? 0)} {s.windUnitSymbol}
                      </dd>
                    </div>
                    <div>
                      <dt>Humidity</dt>
                      <dd>{s.humidity ?? '—'}%</dd>
                    </div>
                    <div>
                      <dt>UV Index</dt>
                      <dd>{s.uvIndex != null ? Math.round(s.uvIndex * 10) / 10 : '—'}</dd>
                    </div>
                  </dl>

                  {s.clothingTip && <p className="compare-tip">{s.clothingTip}</p>}

                  <button
                    type="button"
                    className="btn-open-city"
                    onClick={() => onSelectCity(city)}
                  >
                    Open Full Forecast →
                  </button>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
