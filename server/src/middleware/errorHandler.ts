import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { isDatabaseUnavailableError } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request parameters.',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (isDatabaseUnavailableError(err)) {
    logger.warn('Database unavailable while handling request', {
      path: req.originalUrl,
      method: req.method,
    });
    res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message:
          'PostgreSQL database is not connected yet. Configure DATABASE_URL in server/.env and run migrations.',
      },
    });
    return;
  }

  // Handle missing table (migrations not run yet) cleanly
  if (err && typeof err === 'object' && (err as { code?: string }).code === '42P01') {
    res.status(503).json({
      error: {
        code: 'SCHEMA_NOT_INITIALIZED',
        message: 'Database tables are missing. Run `npm run db:migrate` to initialize the schema.',
      },
    });
    return;
  }

  // PostgreSQL unique violation
  if (err && typeof err === 'object' && (err as { code?: string }).code === '23505') {
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'A record with the same unique identifier already exists.',
      },
    });
    return;
  }

  logger.error('Unhandled server error', {
    path: req.originalUrl,
    method: req.method,
    error: err,
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message:
        env.NODE_ENV === 'production'
          ? 'An unexpected server error occurred.'
          : err instanceof Error
            ? err.message
            : 'Internal server error.',
    },
  });
}
