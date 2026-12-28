import { Router } from 'express';
import { checkDatabaseHealth } from '../../config/db.js';
import { asyncHandler } from '../../middleware/validate.js';
import { todayIST } from '../../utils/dates.js';

export const healthRouter = Router();

healthRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const db = await checkDatabaseHealth();
    const statusCode = db.connected ? 200 : 503;

    res.status(statusCode).json({
      status: db.connected ? 'ok' : 'degraded',
      service: 'sarkarisuchi-api',
      istDate: todayIST(),
      timestamp: new Date().toISOString(),
      database: db,
    });
  })
);
