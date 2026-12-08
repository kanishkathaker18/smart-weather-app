import { Router } from 'express';
import {
  clearSearchHistory,
  listSearchHistory,
  removeSearchHistoryItem,
} from '../services/dataStore.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 25);
    const history = await listSearchHistory(limit);
    res.json({ history });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await removeSearchHistoryItem(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'History item not found.' });
    }
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/', async (_req, res, next) => {
  try {
    await clearSearchHistory();
    res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
});

export default router;
