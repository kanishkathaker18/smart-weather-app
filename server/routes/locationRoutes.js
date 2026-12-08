import { Router } from 'express';
import {
  createSavedLocation,
  deleteSavedLocation,
  listSavedLocations,
  updateSavedLocation,
} from '../services/dataStore.js';
import { getWeatherBundle } from '../services/weatherService.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const withWeather = req.query.withWeather === 'true';
    const unit = req.query.unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
    const windUnit = req.query.windUnit === 'mph' ? 'mph' : 'kmh';

    const locations = await listSavedLocations();

    if (!withWeather || locations.length === 0) {
      return res.json({ locations });
    }

    const enriched = await Promise.all(
      locations.map(async (loc) => {
        try {
          const weather = await getWeatherBundle({
            latitude: loc.latitude,
            longitude: loc.longitude,
            name: loc.name,
            admin1: loc.admin1,
            country: loc.country,
            unit,
            windUnit,
          });
          const maxRainProb12h = (weather.hourly || [])
            .slice(0, 12)
            .reduce((max, h) => Math.max(max, h.precipProbability ?? 0), 0);

          return {
            ...loc,
            weatherSummary: {
              temperature: weather.current.temperature,
              apparentTemperature: weather.current.apparentTemperature,
              high: weather.current.high,
              low: weather.current.low,
              humidity: weather.current.humidity,
              windSpeed: weather.current.windSpeed,
              uvIndex: weather.current.uvIndex,
              usAqi: weather.airQuality?.usAqi ?? null,
              aqiLabel: weather.airQuality?.label ?? null,
              maxRainProb12h,
              sunrise: weather.current.sunrise,
              sunset: weather.current.sunset,
              clothingTip: weather.clothingTip,
              label: weather.current.label,
              icon: weather.current.icon,
              isDay: weather.current.isDay,
              unitSymbol: weather.units.temperature,
              windUnitSymbol: weather.units.wind,
            },
          };
        } catch {
          return { ...loc, weatherSummary: null };
        }
      })
    );

    res.json({ locations: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, admin1, country, latitude, longitude, timezone, isPinned } = req.body || {};
    if (!name || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) {
      return res.status(400).json({ error: 'name, latitude, and longitude are required.' });
    }

    const result = await createSavedLocation({
      name: String(name).trim(),
      admin1: admin1 ? String(admin1).trim() : '',
      country: country ? String(country).trim() : '',
      latitude: Number(latitude),
      longitude: Number(longitude),
      timezone: timezone ? String(timezone) : 'auto',
      isPinned: Boolean(isPinned),
    });

    res.status(result.created ? 201 : 200).json(result);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const updates = {};
    if (typeof req.body?.isPinned === 'boolean') {
      updates.isPinned = req.body.isPinned;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      updates.name = req.body.name.trim();
    }

    const updated = await updateSavedLocation(req.params.id, updates);
    if (!updated) {
      return res.status(404).json({ error: 'Saved location not found.' });
    }
    res.json({ location: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await deleteSavedLocation(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'Saved location not found.' });
    }
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
