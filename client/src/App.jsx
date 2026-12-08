import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { weatherApi } from './api/weatherApi';
import { WeatherIcon } from './components/WeatherIcon';
import { SearchBar } from './components/SearchBar';
import { AdvisoriesBanner } from './components/AdvisoriesBanner';
import { ActivityPlanner } from './components/ActivityPlanner';
import { HourlyChart } from './components/HourlyChart';
import { DailyForecast } from './components/DailyForecast';
import { MetricsGrid } from './components/MetricsGrid';
import { RadarMap } from './components/RadarMap';
import { SavedWatchlist } from './components/SavedWatchlist';
import { AlertRulesPanel, evaluateAlertRule } from './components/AlertRulesPanel';
import { CityComparison } from './components/CityComparison';

const DEFAULT_CITY = {
  name: 'London',
  admin1: 'England',
  country: 'United Kingdom',
  latitude: 51.5085,
  longitude: -0.1257,
  timezone: 'Europe/London',
};

function formatLocalTime(isoTime, tzAbbrev) {
  if (!isoTime) return '';
  const match = String(isoTime).match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return isoTime;
  const [, year, month, day, hourStr, min] = match;
  let h = Number(hourStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  const dateObj = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const dateLabel = dateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return `${dateLabel} · ${h}:${min} ${suffix}${tzAbbrev ? ` (${tzAbbrev})` : ''}`;
}

export default function App() {
  const [unit, setUnit] = useState('celsius');
  const [windUnit, setWindUnit] = useState('kmh');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [weather, setWeather] = useState(null);
  const [locations, setLocations] = useState([]);
  const [history, setHistory] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [dbStatus, setDbStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const [error, setError] = useState('');
  const notifiedIdsRef = useRef(new Set());

  const loadWatchlistAndHistory = useCallback(
    async (u = unit, w = windUnit) => {
      const [locRes, histRes, alertRes] = await Promise.all([
        weatherApi.getSavedLocations({ withWeather: true, unit: u, windUnit: w }).catch(() => ({ locations: [] })),
        weatherApi.getHistory().catch(() => ({ history: [] })),
        weatherApi.getAlerts().catch(() => ({ alerts: [] })),
      ]);
      setLocations(locRes.locations || []);
      setHistory(histRes.history || []);
      setAlerts(alertRes.alerts || []);
      return locRes.locations || [];
    },
    [unit, windUnit]
  );

  const fetchCityWeather = useCallback(
    async (city, { u = unit, w = windUnit, track = false, forceRefresh = false } = {}) => {
      try {
        if (weather) setRefreshing(true);
        else setLoading(true);
        setError('');

        const data = await weatherApi.getWeather({
          latitude: city.latitude,
          longitude: city.longitude,
          name: city.name,
          admin1: city.admin1,
          country: city.country,
          unit: u,
          windUnit: w,
          refresh: forceRefresh,
          track,
        });
        setWeather(data);

        if (track) {
          const histRes = await weatherApi.getHistory().catch(() => null);
          if (histRes?.history) setHistory(histRes.history);
        }
      } catch (err) {
        setError(err.message || 'Failed to fetch live weather data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [unit, windUnit, weather]
  );

  // Initial bootstrap
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [healthRes, prefRes] = await Promise.all([
          weatherApi.getHealth().catch(() => null),
          weatherApi.getPreferences().catch(() => null),
        ]);
        if (!active) return;

        if (healthRes?.database) setDbStatus(healthRes.database);

        const initialUnit = prefRes?.preferences?.unit || 'celsius';
        const initialWind = prefRes?.preferences?.windUnit || 'kmh';
        const initialAuto = prefRes?.preferences?.autoRefresh ?? true;

        setUnit(initialUnit);
        setWindUnit(initialWind);
        setAutoRefresh(initialAuto);

        const saved = await loadWatchlistAndHistory(initialUnit, initialWind);
        if (!active) return;

        const target = saved[0] || DEFAULT_CITY;
        await fetchCityWeather(target, { u: initialUnit, w: initialWind });
      } catch (err) {
        if (active) setError(err.message || 'Unable to connect to Weather API.');
      }
    }
    init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Periodic live auto-refresh every 5 minutes
  useEffect(() => {
    if (!autoRefresh || !weather?.location) return;
    const interval = setInterval(() => {
      fetchCityWeather(weather.location, { forceRefresh: true });
      loadWatchlistAndHistory();
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [autoRefresh, weather?.location, fetchCityWeather, loadWatchlistAndHistory]);

  // Evaluate custom alert rules & trigger browser notifications if enabled
  const triggeredCityKeys = useMemo(() => {
    const keys = new Set();
    for (const rule of alerts) {
      const loc = locations.find(
        (l) => Math.abs(l.latitude - rule.latitude) < 0.08 && Math.abs(l.longitude - rule.longitude) < 0.08
      );
      if (evaluateAlertRule(rule, loc?.weatherSummary)) {
        keys.add(rule.cityName.toLowerCase());
        if (
          notificationsEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted' &&
          !notifiedIdsRef.current.has(rule._id)
        ) {
          notifiedIdsRef.current.add(rule._id);
          try {
            new Notification(`SkyPulse Alert: ${rule.cityName}`, {
              body: `Triggered ${rule.metric} threshold (${rule.threshold}). Current: ${Math.round(
                loc.weatherSummary.temperature
              )}${loc.weatherSummary.unitSymbol}`,
            });
          } catch {
            // Ignore notification errors in restricted environments
          }
        }
      }
    }
    return keys;
  }, [alerts, locations, notificationsEnabled]);

  async function handleEnableNotifications() {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'granted') {
      setNotificationsEnabled((prev) => !prev);
      return;
    }
    const perm = await Notification.requestPermission();
    setNotificationsEnabled(perm === 'granted');
  }

  async function handleToggleUnit(nextUnit) {
    if (nextUnit === unit) return;
    const nextWind = nextUnit === 'fahrenheit' ? 'mph' : 'kmh';
    setUnit(nextUnit);
    setWindUnit(nextWind);
    weatherApi.updatePreferences({ unit: nextUnit, windUnit: nextWind }).catch(() => {});

    if (weather?.location) {
      await fetchCityWeather(weather.location, { u: nextUnit, w: nextWind });
    }
    await loadWatchlistAndHistory(nextUnit, nextWind);
  }

  async function handleToggleAutoRefresh() {
    const next = !autoRefresh;
    setAutoRefresh(next);
    weatherApi.updatePreferences({ autoRefresh: next }).catch(() => {});
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const rev = await weatherApi.reverseGeocode(latitude, longitude);
          await fetchCityWeather(rev.location, { track: true, forceRefresh: true });
          setActiveTab('dashboard');
        } catch (err) {
          setError(err.message || 'Could not determine weather for your location.');
        } finally {
          setLocating(false);
        }
      },
      (geoErr) => {
        setLocating(false);
        setError(geoErr.message || 'Location access denied.');
      },
      { timeout: 10000 }
    );
  }

  const isCurrentSaved = useMemo(() => {
    if (!weather?.location) return false;
    return locations.some(
      (loc) =>
        Math.abs(loc.latitude - weather.location.latitude) < 0.05 &&
        Math.abs(loc.longitude - weather.location.longitude) < 0.05
    );
  }, [locations, weather]);

  async function handleSaveCurrent() {
    if (!weather?.location) return;
    setSaving(true);
    try {
      await weatherApi.saveLocation({
        name: weather.location.name,
        admin1: weather.location.admin1,
        country: weather.location.country,
        latitude: weather.location.latitude,
        longitude: weather.location.longitude,
        timezone: weather.location.timezone,
      });
      await loadWatchlistAndHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePin(loc) {
    try {
      await weatherApi.updateLocation(loc._id, { isPinned: !loc.isPinned });
      await loadWatchlistAndHistory();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteLocation(id) {
    try {
      await weatherApi.deleteLocation(id);
      await loadWatchlistAndHistory();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateAlert(rule) {
    try {
      await weatherApi.createAlert(rule);
      const res = await weatherApi.getAlerts();
      setAlerts(res.alerts || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleAlert(rule) {
    try {
      await weatherApi.updateAlert(rule._id, { enabled: !rule.enabled });
      const res = await weatherApi.getAlerts();
      setAlerts(res.alerts || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteAlert(id) {
    try {
      await weatherApi.deleteAlert(id);
      const res = await weatherApi.getAlerts();
      setAlerts(res.alerts || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleClearHistory() {
    try {
      await weatherApi.clearHistory();
      setHistory([]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleShareSnapshot() {
    if (!weather) return;
    const topAdv = weather.advisories?.[0]?.title || '';
    const text = [
      `${weather.location.name}${weather.location.country ? `, ${weather.location.country}` : ''}: ${Math.round(
        weather.current.temperature
      )}${weather.units.temperature} (${weather.current.label})`,
      `Feels like ${Math.round(weather.current.apparentTemperature)}${weather.units.temperature} · Humidity ${
        weather.current.humidity
      }% · Wind ${Math.round(weather.current.windSpeed)} ${weather.units.wind}`,
      weather.airQuality?.usAqi != null ? `US AQI: ${weather.airQuality.usAqi} (${weather.airQuality.label})` : '',
      topAdv ? `Advisory: ${topAdv}` : '',
      weather.clothingTip ? `Tip: ${weather.clothingTip}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (navigator.share) {
        await navigator.share({ title: `SkyPulse · ${weather.location.name}`, text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2200);
      }
    } catch {
      // User canceled share dialog
    }
  }

  const theme = weather?.current?.theme || 'clear';

  return (
    <div className="app-shell" data-theme={theme}>
      <div className="ambient-glow" aria-hidden="true" />

      <div className="app-container">
        <header className="topbar">
          <div className="brand">
            <div className="brand-mark">
              <WeatherIcon icon={weather?.current?.icon || 'clear'} isDay={weather?.current?.isDay ?? true} size={32} />
            </div>
            <div>
              <h1>SkyPulse</h1>
              <span className="brand-sub">MERN Live Weather</span>
            </div>
          </div>

          <div className="topbar-controls">
            <div className="view-switch" role="tablist" aria-label="View mode">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'dashboard'}
                className={activeTab === 'dashboard' ? 'active' : ''}
                onClick={() => setActiveTab('dashboard')}
              >
                Dashboard
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'compare'}
                className={activeTab === 'compare' ? 'active' : ''}
                onClick={() => setActiveTab('compare')}
              >
                Compare ({locations.length})
              </button>
            </div>

            <button
              type="button"
              className={`live-pill ${autoRefresh ? 'active' : ''}`}
              onClick={handleToggleAutoRefresh}
              title="Toggle 5-minute live auto-refresh"
            >
              <span className="live-dot" />
              <span>{autoRefresh ? 'LIVE · 5m' : 'PAUSED'}</span>
            </button>

            <button
              type="button"
              className="btn-refresh"
              onClick={() => {
                if (weather?.location) {
                  fetchCityWeather(weather.location, { forceRefresh: true });
                  loadWatchlistAndHistory();
                }
              }}
              disabled={refreshing || loading}
              title="Refresh live weather now"
            >
              <span className={refreshing ? 'spin' : ''}>↻</span>
              <span>Refresh</span>
            </button>

            <div className="unit-switch" role="group" aria-label="Temperature unit">
              <button
                type="button"
                className={unit === 'celsius' ? 'active' : ''}
                onClick={() => handleToggleUnit('celsius')}
              >
                °C
              </button>
              <button
                type="button"
                className={unit === 'fahrenheit' ? 'active' : ''}
                onClick={() => handleToggleUnit('fahrenheit')}
              >
                °F
              </button>
            </div>
          </div>
        </header>

        <SearchBar
          onSelectLocation={(city, track) => {
            fetchCityWeather(city, { track });
            setActiveTab('dashboard');
          }}
          onUseMyLocation={handleUseMyLocation}
          locating={locating}
          history={history}
          onClearHistory={handleClearHistory}
          unit={unit}
        />

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}

        {loading && !weather ? (
          <div className="loading-stage glass-card">
            <div className="loader-ring" />
            <p>Fetching live atmospheric telemetry...</p>
          </div>
        ) : (
          <main className="dashboard-grid">
            <div className="main-column">
              {activeTab === 'compare' ? (
                <CityComparison
                  locations={locations}
                  onSelectCity={(city) => {
                    fetchCityWeather(city, { track: false });
                    setActiveTab('dashboard');
                  }}
                />
              ) : (
                weather && (
                  <>
                    <section className="glass-card hero-card">
                      <div className="hero-top">
                        <div className="hero-location">
                          <div className="hero-city-row">
                            <h2>{weather.location.name}</h2>
                            {!isCurrentSaved && (
                              <button
                                type="button"
                                className="btn-pin-inline"
                                onClick={handleSaveCurrent}
                                disabled={saving}
                              >
                                {saving ? 'Saving...' : '+ Save'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-share-inline"
                              onClick={handleShareSnapshot}
                              title="Share or copy live weather summary"
                            >
                              {shareCopied ? '✓ Copied' : '↗ Share'}
                            </button>
                          </div>
                          <p className="hero-region">
                            {[weather.location.admin1, weather.location.country].filter(Boolean).join(', ')}
                          </p>
                          <p className="hero-time">
                            {formatLocalTime(weather.current.time, weather.location.timezoneAbbreviation)}
                          </p>
                        </div>

                        <div className="hero-condition-badge">
                          <WeatherIcon
                            icon={weather.current.icon}
                            isDay={weather.current.isDay}
                            size={76}
                          />
                          <span>{weather.current.label}</span>
                        </div>
                      </div>

                      <div className="hero-bottom">
                        <div className="hero-temp-wrap">
                          <span className="hero-temp">
                            {Math.round(weather.current.temperature)}
                            <small>{weather.units.temperature}</small>
                          </span>
                        </div>

                        <div className="hero-stats">
                          <div className="hero-stat-pill">
                            <span>Feels like</span>
                            <strong>
                              {Math.round(weather.current.apparentTemperature)}
                              {weather.units.temperature}
                            </strong>
                          </div>
                          <div className="hero-stat-pill">
                            <span>High / Low</span>
                            <strong>
                              {Math.round(weather.current.high)}° / {Math.round(weather.current.low)}°
                            </strong>
                          </div>
                          <div className="hero-stat-pill">
                            <span>Humidity</span>
                            <strong>{weather.current.humidity}%</strong>
                          </div>
                          <div className="hero-stat-pill">
                            <span>Wind</span>
                            <strong>
                              {Math.round(weather.current.windSpeed)} {weather.units.wind}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </section>

                    <AdvisoriesBanner
                      advisories={weather.advisories}
                      clothingTip={weather.clothingTip}
                    />

                    <ActivityPlanner
                      windows={weather.activityWindows}
                      unitSymbol={weather.units.temperature}
                    />

                    <HourlyChart hourly={weather.hourly} unitSymbol={weather.units.temperature} />

                    <RadarMap
                      latitude={weather.location.latitude}
                      longitude={weather.location.longitude}
                      cityName={weather.location.name}
                    />

                    <DailyForecast daily={weather.daily} />

                    <MetricsGrid
                      current={weather.current}
                      airQuality={weather.airQuality}
                      units={weather.units}
                    />
                  </>
                )
              )}
            </div>

            <div className="side-column">
              <SavedWatchlist
                locations={locations}
                activeLocation={weather?.location}
                onSelect={(loc, track) => {
                  fetchCityWeather(loc, { track });
                  setActiveTab('dashboard');
                }}
                onTogglePin={handleTogglePin}
                onDelete={handleDeleteLocation}
                isCurrentSaved={isCurrentSaved}
                onSaveCurrent={handleSaveCurrent}
                saving={saving}
                dbConnected={Boolean(dbStatus?.connected)}
                triggeredCityKeys={triggeredCityKeys}
              />

              <AlertRulesPanel
                activeLocation={weather?.location}
                locations={locations}
                alerts={alerts}
                unitSymbol={weather?.units?.temperature || (unit === 'fahrenheit' ? '°F' : '°C')}
                windSymbol={weather?.units?.wind || (windUnit === 'mph' ? 'mph' : 'km/h')}
                onCreateAlert={handleCreateAlert}
                onToggleAlert={handleToggleAlert}
                onDeleteAlert={handleDeleteAlert}
                notificationsEnabled={notificationsEnabled}
                onEnableNotifications={handleEnableNotifications}
              />
            </div>
          </main>
        )}

        <footer className="app-footer">
          <span>
            Live weather &amp; air quality powered by Open-Meteo &amp; RainViewer · Updated{' '}
            {weather?.fetchedAt ? new Date(weather.fetchedAt).toLocaleTimeString() : '—'}
          </span>
          <span className={`db-status-pill ${dbStatus?.connected ? 'db-ok' : 'db-mem'}`}>
            <span className="db-dot" />
            {dbStatus?.connected
              ? `MongoDB (${dbStatus.database || 'connected'})`
              : 'In-memory fallback (connect MongoDB for persistence)'}
          </span>
        </footer>
      </div>
    </div>
  );
}
