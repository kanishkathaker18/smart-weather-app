const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const weatherApi = {
  getHealth() {
    return request('/api/health');
  },

  searchCities(query) {
    return request(`/api/weather/search?q=${encodeURIComponent(query)}`);
  },

  reverseGeocode(lat, lon) {
    return request(`/api/weather/reverse?lat=${lat}&lon=${lon}`);
  },

  getWeather({ latitude, longitude, name, admin1, country, unit, windUnit, refresh = false, track = false }) {
    const params = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
      unit: unit || 'celsius',
      windUnit: windUnit || 'kmh',
    });
    if (name) params.set('name', name);
    if (admin1) params.set('admin1', admin1);
    if (country) params.set('country', country);
    if (refresh) params.set('refresh', 'true');
    if (track) params.set('track', 'true');
    return request(`/api/weather?${params.toString()}`);
  },

  getSavedLocations({ withWeather = true, unit = 'celsius', windUnit = 'kmh' } = {}) {
    const params = new URLSearchParams({
      withWeather: String(withWeather),
      unit,
      windUnit,
    });
    return request(`/api/locations?${params.toString()}`);
  },

  saveLocation(location) {
    return request('/api/locations', {
      method: 'POST',
      body: JSON.stringify(location),
    });
  },

  updateLocation(id, updates) {
    return request(`/api/locations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  deleteLocation(id) {
    return request(`/api/locations/${id}`, {
      method: 'DELETE',
    });
  },

  getHistory() {
    return request('/api/history');
  },

  deleteHistoryItem(id) {
    return request(`/api/history/${id}`, { method: 'DELETE' });
  },

  clearHistory() {
    return request('/api/history', { method: 'DELETE' });
  },

  getPreferences() {
    return request('/api/preferences');
  },

  updatePreferences(updates) {
    return request('/api/preferences', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  getAlerts() {
    return request('/api/alerts');
  },

  createAlert(rule) {
    return request('/api/alerts', {
      method: 'POST',
      body: JSON.stringify(rule),
    });
  },

  updateAlert(id, updates) {
    return request(`/api/alerts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  deleteAlert(id) {
    return request(`/api/alerts/${id}`, {
      method: 'DELETE',
    });
  },
};
