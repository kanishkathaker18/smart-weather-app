import { Router } from 'express';
import {
  createAlertRule,
  deleteAlertRule,
  listAlertRules,
  updateAlertRule,
} from '../services/dataStore.js';

const router = Router();
const VALID_METRICS = new Set(['rainProb', 'aqi', 'tempHigh', 'tempLow', 'windSpeed']);

router.get('/', async (_req, res, next) => {
  try {
    const alerts = await listAlertRules();
    res.json({ alerts });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { cityName, latitude, longitude, metric, threshold } = req.body || {};
    if (
      !cityName ||
      !Number.isFinite(Number(latitude)) ||
      !Number.isFinite(Number(longitude)) ||
      !VALID_METRICS.has(metric) ||
      !Number.isFinite(Number(threshold))
    ) {
      return res.status(400).json({
        error: 'cityName, latitude, longitude, valid metric, and numeric threshold are required.',
      });
    }

    const alert = await createAlertRule({
      cityName: String(cityName).trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      metric,
      threshold: Number(threshold),
    });

    res.status(201).json({ alert });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const updates = {};
    if (typeof req.body?.enabled === 'boolean') updates.enabled = req.body.enabled;
    if (Number.isFinite(Number(req.body?.threshold))) updates.threshold = Number(req.body.threshold);

    const updated = await updateAlertRule(req.params.id, updates);
    if (!updated) {
      return res.status(404).json({ error: 'Alert rule not found.' });
    }
    res.json({ alert: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await deleteAlertRule(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'Alert rule not found.' });
    }
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
