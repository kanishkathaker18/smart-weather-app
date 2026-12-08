import React, { useEffect, useRef, useState } from 'react';
import { weatherApi } from '../api/weatherApi';

export function SearchBar({ onSelectLocation, onUseMyLocation, locating, history, onClearHistory, unit = 'celsius' }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const containerRef = useRef(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await weatherApi.searchCities(trimmed);
        if (!cancelled) {
          setResults(data.results || []);
          setOpen(true);
          setActiveIdx(-1);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 260);

    
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function choose(city) {
    setQuery('');
    setResults([]);
    setOpen(false);
    onSelectLocation(city, true);
  }

  function handleKeyDown(e) {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      choose(results[activeIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="search-section" ref={containerRef}>
      <div className="search-row">
        <div className="search-input-wrap">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="text"
            className="search-input"
            placeholder="Search any city worldwide (e.g. Tokyo, Mumbai, Paris)..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.trim().length >= 2) setOpen(true);
            }}
            onFocus={() => {
              if (results.length > 0) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            aria-label="Search city"
          />
          {loading && <span className="spinner-mini" aria-label="Searching" />}
          {query && !loading && (
            <button
              type="button"
              className="clear-input-btn"
              onClick={() => {
                setQuery('');
                setResults([]);
                setOpen(false);
              }}
              aria-label="Clear search"
            >
              ×
            </button>
          )}

          {open && (results.length > 0 || (!loading && query.trim().length >= 2)) && (
            <ul className="search-dropdown" role="listbox">
              {results.length === 0 ? (
                <li className="search-empty">No matching cities found for &ldquo;{query.trim()}&rdquo;</li>
              ) : (
                results.map((city, idx) => (
                  <li key={city.id}>
                    <button
                      type="button"
                      className={`search-option ${idx === activeIdx ? 'active' : ''}`}
                      onClick={() => choose(city)}
                    >
                      <span className="option-main">
                        <strong>{city.name}</strong>
                        <span className="option-sub">
                          {[city.admin1, city.country].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <span className="option-coords">
                        {city.latitude.toFixed(2)}°, {city.longitude.toFixed(2)}°
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>

        <button
          type="button"
          className="btn-locate"
          onClick={onUseMyLocation}
          disabled={locating}
          title="Use my current GPS location"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v3m0 14v3M2 12h3m14 0h3" strokeLinecap="round" />
            <circle cx="12" cy="12" r="5" />
            <circle cx="12" cy="12" r="1.5" fill="currentColor" />
          </svg>
          <span>{locating ? 'Locating...' : 'My Location'}</span>
        </button>
      </div>

      {history.length > 0 && (
        <div className="history-strip">
          <span className="history-label">Recent:</span>
          <div className="history-chips">
            {history.slice(0, 6).map((item) => (
              <button
                key={item._id}
                type="button"
                className="history-chip"
                onClick={() => onSelectLocation(item, false)}
              >
                <span>{item.name}</span>
                {item.lastTemp != null && (
                  <span className="chip-temp">
                    {Math.round(unit === 'fahrenheit' ? (item.lastTemp * 9) / 5 + 32 : item.lastTemp)}°
                  </span>
                )}
              </button>
            ))}
            <button type="button" className="history-clear-btn" onClick={onClearHistory}>
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
