import crypto from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import SavedLocation from '../models/SavedLocation.js';
import SearchHistory from '../models/SearchHistory.js';
import WeatherPreference from '../models/WeatherPreference.js';
import AlertRule from '../models/AlertRule.js';

const memoryLocations = [
  {
    _id: 'seed-london',
    name: 'London',
    admin1: 'England',
    country: 'United Kingdom',
    latitude: 51.5085,
    longitude: -0.1257,
    timezone: 'Europe/London',
    isPinned: true,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'seed-tokyo',
    name: 'Tokyo',
    admin1: 'Tokyo',
    country: 'Japan',
    latitude: 35.6895,
    longitude: 139.6917,
    timezone: 'Asia/Tokyo',
    isPinned: false,
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'seed-newyork',
    name: 'New York',
    admin1: 'New York',
    country: 'United States',
    latitude: 40.7143,
    longitude: -74.006,
    timezone: 'America/New_York',
    isPinned: false,
    createdAt: new Date().toISOString(),
  },
];

let memoryHistory = [];
let memoryAlerts = [];

let memoryPreferences = {
  key: 'default',
  unit: 'celsius',
  windUnit: 'kmh',
  autoRefresh: true,
};

function roundCoord(val) {
  return Math.round(Number(val) * 10000) / 10000;
}

export async function listSavedLocations() {
  if (isMongoConnected()) {
    return SavedLocation.find().sort({ isPinned: -1, createdAt: -1 }).lean();
  }
  return [...memoryLocations].sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
}

export async function createSavedLocation(payload) {
  const latitude = roundCoord(payload.latitude);
  const longitude = roundCoord(payload.longitude);

  if (isMongoConnected()) {
    const existing = await SavedLocation.findOne({ latitude, longitude }).lean();
    if (existing) {
      return { location: existing, created: false };
    }
    const created = await SavedLocation.create({
      name: payload.name,
      admin1: payload.admin1 || '',
      country: payload.country || '',
      latitude,
      longitude,
      timezone: payload.timezone || 'auto',
      isPinned: Boolean(payload.isPinned),
    });
    return { location: created.toObject(), created: true };
  }

  const existing = memoryLocations.find(
    (loc) => Math.abs(loc.latitude - latitude) < 0.01 && Math.abs(loc.longitude - longitude) < 0.01
  );
  if (existing) {
    return { location: existing, created: false };
  }

  const created = {
    _id: crypto.randomUUID(),
    name: payload.name,
    admin1: payload.admin1 || '',
    country: payload.country || '',
    latitude,
    longitude,
    timezone: payload.timezone || 'auto',
    isPinned: Boolean(payload.isPinned),
    createdAt: new Date().toISOString(),
  };
  memoryLocations.unshift(created);
  return { location: created, created: true };
}

export async function updateSavedLocation(id, updates) {
  if (isMongoConnected()) {
    return SavedLocation.findByIdAndUpdate(id, updates, { new: true }).lean();
  }
  const index = memoryLocations.findIndex((loc) => loc._id === id);
  if (index === -1) return null;
  memoryLocations[index] = { ...memoryLocations[index], ...updates };
  return memoryLocations[index];
}

export async function deleteSavedLocation(id) {
  if (isMongoConnected()) {
    return SavedLocation.findByIdAndDelete(id).lean();
  }
  const index = memoryLocations.findIndex((loc) => loc._id === id);
  if (index === -1) return null;
  const [removed] = memoryLocations.splice(index, 1);
  return removed;
}

export async function listSearchHistory(limit = 10) {
  if (isMongoConnected()) {
    return SearchHistory.find().sort({ searchedAt: -1 }).limit(limit).lean();
  }
  return memoryHistory.slice(0, limit);
}

export async function recordSearchHistory(entry) {
  const latitude = roundCoord(entry.latitude);
  const longitude = roundCoord(entry.longitude);

  if (isMongoConnected()) {
    await SearchHistory.deleteMany({
      latitude: { $gte: latitude - 0.02, $lte: latitude + 0.02 },
      longitude: { $gte: longitude - 0.02, $lte: longitude + 0.02 },
    });
    const created = await SearchHistory.create({
      name: entry.name,
      admin1: entry.admin1 || '',
      country: entry.country || '',
      latitude,
      longitude,
      lastTemp: entry.lastTemp ?? null,
      condition: entry.condition || '',
      searchedAt: new Date(),
    });
    // Trim history beyond 15 records
    const overflow = await SearchHistory.find().sort({ searchedAt: -1 }).skip(15).select('_id').lean();
    if (overflow.length > 0) {
      await SearchHistory.deleteMany({ _id: { $in: overflow.map((d) => d._id) } });
    }
    return created.toObject();
  }

  memoryHistory = memoryHistory.filter(
    (item) => Math.abs(item.latitude - latitude) >= 0.02 || Math.abs(item.longitude - longitude) >= 0.02
  );
  const created = {
    _id: crypto.randomUUID(),
    name: entry.name,
    admin1: entry.admin1 || '',
    country: entry.country || '',
    latitude,
    longitude,
    lastTemp: entry.lastTemp ?? null,
    condition: entry.condition || '',
    searchedAt: new Date().toISOString(),
  };
  memoryHistory.unshift(created);
  memoryHistory = memoryHistory.slice(0, 15);
  return created;
}

export async function removeSearchHistoryItem(id) {
  if (isMongoConnected()) {
    return SearchHistory.findByIdAndDelete(id).lean();
  }
  const index = memoryHistory.findIndex((item) => item._id === id);
  if (index === -1) return null;
  const [removed] = memoryHistory.splice(index, 1);
  return removed;
}

export async function clearSearchHistory() {
  if (isMongoConnected()) {
    await SearchHistory.deleteMany({});
    return;
  }
  memoryHistory = [];
}

export async function getPreferences() {
  if (isMongoConnected()) {
    let pref = await WeatherPreference.findOne({ key: 'default' }).lean();
    if (!pref) {
      pref = (await WeatherPreference.create({ key: 'default' })).toObject();
    }
    return pref;
  }
  return memoryPreferences;
}

export async function updatePreferences(updates) {
  const allowed = {};
  if (updates.unit === 'celsius' || updates.unit === 'fahrenheit') {
    allowed.unit = updates.unit;
  }
  if (updates.windUnit === 'kmh' || updates.windUnit === 'mph') {
    allowed.windUnit = updates.windUnit;
  }
  if (typeof updates.autoRefresh === 'boolean') {
    allowed.autoRefresh = updates.autoRefresh;
  }

  if (isMongoConnected()) {
    return WeatherPreference.findOneAndUpdate(
      { key: 'default' },
      { $set: allowed, $setOnInsert: { key: 'default' } },
      { new: true, upsert: true }
    ).lean();
  }

  memoryPreferences = { ...memoryPreferences, ...allowed };
  return memoryPreferences;
}

export async function listAlertRules() {
  if (isMongoConnected()) {
    return AlertRule.find().sort({ createdAt: -1 }).lean();
  }
  return [...memoryAlerts];
}

export async function createAlertRule(payload) {
  const latitude = roundCoord(payload.latitude);
  const longitude = roundCoord(payload.longitude);

  if (isMongoConnected()) {
    const created = await AlertRule.create({
      cityName: payload.cityName,
      latitude,
      longitude,
      metric: payload.metric,
      threshold: Number(payload.threshold),
      enabled: true,
    });
    return created.toObject();
  }

  const created = {
    _id: crypto.randomUUID(),
    cityName: payload.cityName,
    latitude,
    longitude,
    metric: payload.metric,
    threshold: Number(payload.threshold),
    enabled: true,
    createdAt: new Date().toISOString(),
  };
  memoryAlerts.unshift(created);
  return created;
}

export async function updateAlertRule(id, updates) {
  if (isMongoConnected()) {
    return AlertRule.findByIdAndUpdate(id, updates, { new: true }).lean();
  }
  const index = memoryAlerts.findIndex((a) => a._id === id);
  if (index === -1) return null;
  memoryAlerts[index] = { ...memoryAlerts[index], ...updates };
  return memoryAlerts[index];
}

export async function deleteAlertRule(id) {
  if (isMongoConnected()) {
    return AlertRule.findByIdAndDelete(id).lean();
  }
  const index = memoryAlerts.findIndex((a) => a._id === id);
  if (index === -1) return null;
  const [removed] = memoryAlerts.splice(index, 1);
  return removed;
}
