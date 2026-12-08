import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function formatFrameTime(unixSec) {
  if (!unixSec) return '';
  return new Date(unixSec * 1000).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function RadarMap({ latitude, longitude, cityName }) {
  const mapNodeRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const radarLayerRef = useRef(null);

  const [frames, setFrames] = useState([]);
  const [host, setHost] = useState('https://tilecache.rainviewer.com');
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [radarError, setRadarError] = useState('');

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapNodeRef.current || mapRef.current) return;

    const map = L.map(mapNodeRef.current, {
      center: [latitude, longitude],
      zoom: 7,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
      className: 'radar-basemap-tile',
    }).addTo(map);

    const marker = L.circleMarker([latitude, longitude], {
      radius: 7,
      color: '#f8fafc',
      weight: 2,
      fillColor: '#38bdf8',
      fillOpacity: 1,
    })
      .addTo(map)
      .bindPopup(cityName || 'Selected Location');

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      radarLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recenter when city changes
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    mapRef.current.setView([latitude, longitude], 7, { animate: true });
    markerRef.current.setLatLng([latitude, longitude]).setPopupContent(cityName || 'Selected Location');
  }, [latitude, longitude, cityName]);

  // Fetch RainViewer radar frames
  useEffect(() => {
    let active = true;
    async function loadRadar() {
      try {
        setRadarError('');
        const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
        if (!res.ok) throw new Error('Radar feed unavailable');
        const data = await res.json();
        if (!active) return;

        const past = data?.radar?.past || [];
        const nowcast = data?.radar?.nowcast || [];
        const combined = [...past.slice(-6), ...nowcast.slice(0, 3)];
        if (data?.host) setHost(data.host);
        setFrames(combined);
        setFrameIdx(Math.max(past.slice(-6).length - 1, 0));
      } catch {
        if (active) setRadarError('Live precipitation radar tiles are temporarily unavailable.');
      }
    }
    loadRadar();
    return () => {
      active = false;
    };
  }, [latitude, longitude]);

  // Render active radar tile frame
  useEffect(() => {
    const map = mapRef.current;
    const frame = frames[frameIdx];
    if (!map || !frame) return;

    if (radarLayerRef.current) {
      map.removeLayer(radarLayerRef.current);
    }

    const layer = L.tileLayer(`${host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`, {
      opacity: 0.65,
      zIndex: 10,
      attribution: 'RainViewer',
    });
    layer.addTo(map);
    radarLayerRef.current = layer;
  }, [frames, frameIdx, host]);

  // Play animation loop
  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const timer = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, 850);
    return () => clearInterval(timer);
  }, [playing, frames.length]);

  const activeFrame = frames[frameIdx];

  return (
    <section className="glass-card radar-card">
      <div className="card-header">
        <div>
          <h2>Live Precipitation Radar</h2>
          <span className="card-subtitle">Real-time rain cloud movement around {cityName}</span>
        </div>

        {frames.length > 0 && (
          <div className="radar-controls">
            <button
              type="button"
              className="btn-radar-play"
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? '❚❚ Pause' : '▶ Animate'}
            </button>
            <span className="radar-timestamp">
              {activeFrame ? formatFrameTime(activeFrame.time) : 'Live'}
            </span>
          </div>
        )}
      </div>

      {radarError && <p className="radar-note">{radarError}</p>}

      <div className="radar-map-frame" ref={mapNodeRef} />

      {frames.length > 1 && (
        <div className="radar-scrubber">
          <span>Past</span>
          <input
            type="range"
            min={0}
            max={frames.length - 1}
            value={frameIdx}
            onChange={(e) => {
              setPlaying(false);
              setFrameIdx(Number(e.target.value));
            }}
            aria-label="Radar timeline"
          />
          <span>Forecast</span>
        </div>
      )}
    </section>
  );
}
