import { Router } from 'express';
import { asyncHandler } from '../../middleware/validate.js';
import { getHomepageData } from './home.service.js';

export const homeRouter = Router();

homeRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const data = await getHomepageData();
    res.json({ data });
  })
);
