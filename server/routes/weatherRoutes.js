import { Router } from 'express';
import { getWeatherBundle, reverseGeocode, searchCities } from '../services/weatherService.js';
import { recordSearchHistory } from '../services/dataStore.js';

const router = Router();

router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.json({ results: [] });
    }
    const results = await searchCities(q);
    res.json({ results });
  } catch (err) {
    next(err);
  }
});

router.get('/reverse', async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ error: 'Valid lat and lon query parameters are required.' });
    }
    const location = await reverseGeocode(lat, lon);
    res.json({ location });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ error: 'Valid lat and lon query parameters are required.' });
    }

    const name = req.query.name ? String(req.query.name) : undefined;
    const admin1 = req.query.admin1 ? String(req.query.admin1) : '';
    const country = req.query.country ? String(req.query.country) : '';
    const unit = req.query.unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
    const windUnit = req.query.windUnit === 'mph' ? 'mph' : 'kmh';
    const forceRefresh = req.query.refresh === 'true';
    const trackHistory = req.query.track === 'true';

    const bundle = await getWeatherBundle({
      latitude: lat,
      longitude: lon,
      name,
      admin1,
      country,
      unit,
      windUnit,
      forceRefresh,
    });

    if (trackHistory && bundle.location?.name) {
      const rawTemp = bundle.current?.temperature;
      const tempCelsius =
        rawTemp != null && unit === 'fahrenheit' ? Math.round((((rawTemp - 32) * 5) / 9) * 10) / 10 : rawTemp ?? null;
      await recordSearchHistory({
        name: bundle.location.name,
        admin1: bundle.location.admin1,
        country: bundle.location.country,
        latitude: bundle.location.latitude,
        longitude: bundle.location.longitude,
        lastTemp: tempCelsius,
        condition: bundle.current?.label || '',
      }).catch(() => {});
    }

    res.json(bundle);
  } catch (err) {
    next(err);
  }
});

export default router;
