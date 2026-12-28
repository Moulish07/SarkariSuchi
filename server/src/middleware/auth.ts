import type { NextFunction, Request, Response } from 'express';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { hashToken } from '../utils/password.js';
import { AppError } from './errorHandler.js';

export interface AuthPrincipal {
  sessionId: string;
  principalType: 'user' | 'admin';
  id: string;
  email: string;
  fullName: string;
  role: 'user' | 'editor' | 'admin' | 'super_admin';
}

declare global {
  namespace Express {
    interface Request {
      principal?: AuthPrincipal;
    }
  }
}

export async function attachSession(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    next();
    return;
  }

  try {
    const tokenHash = hashToken(token);
    const { rows } = await pool.query<{
      session_id: string;
      principal_type: 'user' | 'admin';
      user_id: string | null;
      admin_user_id: string | null;
      user_email: string | null;
      user_name: string | null;
      user_status: string | null;
      admin_email: string | null;
      admin_name: string | null;
      admin_role: 'editor' | 'admin' | 'super_admin' | null;
      admin_active: boolean | null;
    }>(
      `SELECT
         s.id AS session_id,
         s.principal_type,
         s.user_id,
         s.admin_user_id,
         u.email AS user_email,
         u.full_name AS user_name,
         u.status AS user_status,
         a.email AS admin_email,
         a.full_name AS admin_name,
         a.role AS admin_role,
         a.is_active AS admin_active
       FROM sessions s
       LEFT JOIN users u ON u.id = s.user_id
       LEFT JOIN admin_users a ON a.id = s.admin_user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );

    const row = rows[0];
    if (!row) {
      next();
      return;
    }

    if (row.principal_type === 'user' && row.user_id && row.user_status === 'active') {
      req.principal = {
        sessionId: row.session_id,
        principalType: 'user',
        id: row.user_id,
        email: row.user_email ?? '',
        fullName: row.user_name ?? '',
        role: 'user',
      };
    } else if (row.principal_type === 'admin' && row.admin_user_id && row.admin_active) {
      req.principal = {
        sessionId: row.session_id,
        principalType: 'admin',
        id: row.admin_user_id,
        email: row.admin_email ?? '',
        fullName: row.admin_name ?? '',
        role: row.admin_role ?? 'editor',
      };
    }
    next();
  } catch {
    // Public routes remain accessible even if session lookup fails when DB is offline.
    next();
  }
}

export function requireUser(req: Request, _res: Response, next: NextFunction): void {
  if (!req.principal || req.principal.principalType !== 'user') {
    next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to access this resource.'));
    return;
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.principal || req.principal.principalType !== 'admin') {
    next(new AppError(403, 'FORBIDDEN', 'Administrator authorization is required.'));
    return;
  }
  next();
}
