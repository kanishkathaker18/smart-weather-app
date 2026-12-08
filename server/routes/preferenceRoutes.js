import { Router } from 'express';
import { getPreferences, updatePreferences } from '../services/dataStore.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const preferences = await getPreferences();
    res.json({ preferences });
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const preferences = await updatePreferences(req.body || {});
    res.json({ preferences });
  } catch (err) {
    next(err);
  }
});

export default router;
