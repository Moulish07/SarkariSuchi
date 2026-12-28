import { Router } from 'express';
import { asyncHandler } from '../../middleware/validate.js';
import { cachedFetch } from '../../utils/cache.js';
import { getHomepageData } from './home.service.js';

export const homeRouter = Router();

homeRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const data = await cachedFetch('home', getHomepageData, 120_000, 900_000);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json({ data });
  })
);
