import React, { useState } from 'react';

const METRIC_META = {
  rainProb: { label: 'Rain Chance ≥', unit: '%', defaultThreshold: 60 },
  aqi: { label: 'US AQI ≥', unit: '', defaultThreshold: 150 },
  tempHigh: { label: 'Temp ≥', unit: '°', defaultThreshold: 35 },
  tempLow: { label: 'Temp ≤', unit: '°', defaultThreshold: 5 },
  windSpeed: { label: 'Wind ≥', unit: 'km/h', defaultThreshold: 35 },
};

export function evaluateAlertRule(rule, summary) {
  if (!rule.enabled || !summary) return false;
  switch (rule.metric) {
    case 'rainProb':
      return (summary.maxRainProb12h ?? 0) >= rule.threshold;
    case 'aqi':
      return summary.usAqi != null && summary.usAqi >= rule.threshold;
    case 'tempHigh':
      return summary.temperature != null && summary.temperature >= rule.threshold;
    case 'tempLow':
      return summary.temperature != null && summary.temperature <= rule.threshold;
    case 'windSpeed':
      return summary.windSpeed != null && summary.windSpeed >= rule.threshold;
    default:
      return false;
  }
}

export function AlertRulesPanel({
  activeLocation,
  locations = [],
  alerts = [],
  unitSymbol = '°C',
  windSymbol = 'km/h',
  onCreateAlert,
  onToggleAlert,
  onDeleteAlert,
  notificationsEnabled,
  onEnableNotifications,
}) {
  const [metric, setMetric] = useState('rainProb');
  const [threshold, setThreshold] = useState(60);
  const [submitting, setSubmitting] = useState(false);

  function findSummaryForAlert(rule) {
    const match = locations.find(
      (loc) =>
        Math.abs(loc.latitude - rule.latitude) < 0.08 &&
        Math.abs(loc.longitude - rule.longitude) < 0.08
    );
    return match?.weatherSummary || null;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!activeLocation) return;
    setSubmitting(true);
    try {
      await onCreateAlert({
        cityName: activeLocation.name,
        latitude: activeLocation.latitude,
        longitude: activeLocation.longitude,
        metric,
        threshold: Number(threshold),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="glass-card alerts-card">
      <div className="watchlist-header">
        <div>
          <h2>Custom Watch Alerts</h2>
          <span className="card-subtitle">Real-time threshold triggers</span>
        </div>
        {typeof Notification !== 'undefined' && (
          <button
            type="button"
            className={`btn-notify ${notificationsEnabled ? 'on' : ''}`}
            onClick={onEnableNotifications}
            title="Enable browser desktop alerts"
          >
            {notificationsEnabled ? '🔔 Alerts On' : '🔕 Enable Push'}
          </button>
        )}
      </div>

      {activeLocation && (
        <form className="alert-form" onSubmit={handleSubmit}>
          <span className="alert-target">
            For <strong>{activeLocation.name}</strong>:
          </span>
          <div className="alert-form-row">
            <select
              value={metric}
              onChange={(e) => {
                const next = e.target.value;
                setMetric(next);
                setThreshold(METRIC_META[next].defaultThreshold);
              }}
              aria-label="Alert metric"
            >
              <option value="rainProb">Rain ≥ (%)</option>
              <option value="aqi">US AQI ≥</option>
              <option value="tempHigh">Temp ≥ ({unitSymbol})</option>
              <option value="tempLow">Temp ≤ ({unitSymbol})</option>
              <option value="windSpeed">Wind ≥ ({windSymbol})</option>
            </select>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              required
              aria-label="Threshold value"
            />
            <button type="submit" className="btn-add-alert" disabled={submitting}>
              {submitting ? '...' : 'Add'}
            </button>
          </div>
        </form>
      )}

      {alerts.length === 0 ? (
        <p className="alerts-empty">
          No alert rules yet. Set a rain, AQI, temperature, or wind trigger above.
        </p>
      ) : (
        <ul className="alerts-list">
          {alerts.map((rule) => {
            const meta = METRIC_META[rule.metric] || { label: rule.metric, unit: '' };
            const summary = findSummaryForAlert(rule);
            const triggered = evaluateAlertRule(rule, summary);
            const displayUnit =
              rule.metric === 'tempHigh' || rule.metric === 'tempLow'
                ? unitSymbol
                : rule.metric === 'windSpeed'
                ? ` ${windSymbol}`
                : meta.unit;

            return (
              <li key={rule._id} className={`alert-rule-item ${triggered ? 'triggered' : ''}`}>
                <div className="alert-rule-info">
                  <div className="alert-rule-title">
                    <strong>{rule.cityName}</strong>
                    {triggered && <span className="triggered-badge">TRIGGERED</span>}
                  </div>
                  <span>
                    {meta.label} {rule.threshold}
                    {displayUnit}
                  </span>
                </div>

                <div className="alert-rule-actions">
                  <button
                    type="button"
                    className={`icon-action ${rule.enabled ? 'pinned' : ''}`}
                    onClick={() => onToggleAlert(rule)}
                    title={rule.enabled ? 'Pause rule' : 'Enable rule'}
                  >
                    {rule.enabled ? '✓' : '○'}
                  </button>
                  <button
                    type="button"
                    className="icon-action delete"
                    onClick={() => onDeleteAlert(rule._id)}
                    title="Delete rule"
                  >
                    ×
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
