import React from 'react';
import { WeatherIcon } from './WeatherIcon';

export function SavedWatchlist({
  locations = [],
  activeLocation,
  onSelect,
  onTogglePin,
  onDelete,
  isCurrentSaved,
  onSaveCurrent,
  saving,
  dbConnected = false,
  triggeredCityKeys = new Set(),
}) {
  return (
    <aside className="glass-card watchlist-card">
      <div className="watchlist-header">
        <div>
          <h2>Saved Cities</h2>
          <span className="card-subtitle">{dbConnected ? 'MongoDB watchlist' : 'Saved watchlist'}</span>
        </div>
        {!isCurrentSaved && activeLocation && (
          <button
            type="button"
            className="btn-save-city"
            onClick={onSaveCurrent}
            disabled={saving}
          >
            {saving ? 'Saving...' : '+ Save City'}
          </button>
        )}
      </div>

      {locations.length === 0 ? (
        <div className="watchlist-empty">
          <p>No saved cities yet. Search any city and click <strong>+ Save City</strong> to pin it here.</p>
        </div>
      ) : (
        <div className="watchlist-items">
          {locations.map((loc) => {
            const isSelected =
              activeLocation &&
              Math.abs(loc.latitude - activeLocation.latitude) < 0.05 &&
              Math.abs(loc.longitude - activeLocation.longitude) < 0.05;
            const summary = loc.weatherSummary;

            return (
              <div
                key={loc._id}
                className={`watchlist-item ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelect(loc, false)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(loc, false);
                  }
                }}
              >
                <div className="watchlist-item-left">
                  <div className="watchlist-name-row">
                    <span className="watchlist-city">{loc.name}</span>
                    {loc.isPinned && <span className="pin-tag">PIN</span>}
                    {triggeredCityKeys.has(`${loc.name.toLowerCase()}`) && (
                      <span className="alert-dot-tag" title="Alert rule triggered">
                        !
                      </span>
                    )}
                  </div>
                  <span className="watchlist-country">
                    {[loc.admin1, loc.country].filter(Boolean).join(', ') || 'Saved location'}
                  </span>
                  {summary && <span className="watchlist-cond">{summary.label}</span>}
                </div>

                <div className="watchlist-item-right">
                  {summary ? (
                    <div className="watchlist-temp-group">
                      <WeatherIcon icon={summary.icon} isDay={summary.isDay} size={30} />
                      <div className="watchlist-temps">
                        <strong>{Math.round(summary.temperature)}°</strong>
                        <span>
                          {Math.round(summary.high)}° / {Math.round(summary.low)}°
                        </span>
                      </div>
                    </div>
                  ) : (
                    <span className="watchlist-loading">--°</span>
                  )}

                  <div className="watchlist-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={`icon-action ${loc.isPinned ? 'pinned' : ''}`}
                      onClick={() => onTogglePin(loc)}
                      title={loc.isPinned ? 'Unpin city' : 'Pin city to top'}
                      aria-label={loc.isPinned ? 'Unpin city' : 'Pin city'}
                    >
                      ★
                    </button>
                    <button
                      type="button"
                      className="icon-action delete"
                      onClick={() => onDelete(loc._id)}
                      title="Remove city"
                      aria-label="Remove city"
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
