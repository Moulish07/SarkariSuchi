import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

type ValidationTarget = 'body' | 'query' | 'params';

export function validateRequest<T>(schema: ZodType<T>, target: ValidationTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      next(result.error);
      return;
    }
    req[target] = result.data as Request[ValidationTarget];
    next();
  };
}

/**
 * Wraps async route handlers so rejected promises flow cleanly to errorHandler.
 */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
