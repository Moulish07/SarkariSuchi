import type { Request, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { logger } from '../../utils/logger.js';
import { isSmtpConfigured, sendPasswordResetEmail } from '../../utils/mailer.js';
import { generateOpaqueToken, hashPassword, hashToken, verifyPassword } from '../../utils/password.js';

export const authRouter = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(255),
  password: z.string().min(1, 'Password is required.').max(128),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(255),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Reset token is invalid.').max(200),
  newPassword: z.string().min(8, 'Password must be at least 8 characters long.').max(128),
});

function setSessionCookie(res: Response, token: string): void {
  res.cookie(env.SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(env.SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
}

async function createDbSession(
  req: Request,
  principalType: 'user' | 'admin',
  principalId: string
): Promise<string> {
  const token = generateOpaqueToken(32);
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
  const userAgent = typeof req.headers['user-agent'] === 'string'
    ? req.headers['user-agent'].slice(0, 80)
    : null;
  const ip = req.ip || null;

  await pool.query(
    `INSERT INTO sessions (token_hash, principal_type, user_id, admin_user_id, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5::inet, $6, $7)`,
    [
      tokenHash,
      principalType,
      principalType === 'user' ? principalId : null,
      principalType === 'admin' ? principalId : null,
      ip,
      userAgent,
      expiresAt,
    ]
  );

  return token;
}

authRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    if (!req.principal) {
      res.json({ user: null });
      return;
    }

    if (req.principal.principalType === 'user') {
      const { rows } = await pool.query<{
        id: string;
        full_name: string;
        email: string;
        preferred_state: string | null;
        email_verified: boolean;
        created_at: string;
      }>(
        `SELECT id, full_name, email, preferred_state, email_verified, created_at
         FROM users WHERE id = $1 LIMIT 1`,
        [req.principal.id]
      );
      const user = rows[0];
      if (!user) {
        res.json({ user: null });
        return;
      }

      const savedIdsRes = await pool.query<{ job_id: string }>(
        'SELECT job_id FROM saved_jobs WHERE user_id = $1',
        [user.id]
      );

      res.json({
        user: {
          id: user.id,
          principalType: 'user',
          role: 'user',
          fullName: user.full_name,
          email: user.email,
          preferredState: user.preferred_state,
          emailVerified: user.email_verified,
          createdAt: user.created_at,
          savedJobIds: savedIdsRes.rows.map((r) => r.job_id),
        },
      });
      return;
    }

    res.json({
      user: {
        id: req.principal.id,
        principalType: 'admin',
        role: req.principal.role,
        fullName: req.principal.fullName,
        email: req.principal.email,
        preferredState: null,
        emailVerified: true,
        savedJobIds: [],
      },
    });
  })
);

// Public registration creates ONLY standard aspirant accounts (`users` table).
authRouter.post(
  '/register',
  authRateLimiter,
  validateRequest(registerSchema),
  asyncHandler(async (req, res) => {
    const { fullName, email, password } = req.body as z.infer<typeof registerSchema>;

    const existing = await pool.query(
      'SELECT 1 FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    );
    if ((existing.rowCount ?? 0) > 0) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
    }

    const passwordHash = await hashPassword(password);
    const { rows } = await pool.query<{
      id: string;
      full_name: string;
      email: string;
      preferred_state: string | null;
      email_verified: boolean;
      created_at: string;
    }>(
      `INSERT INTO users (full_name, email, password_hash, status)
       VALUES ($1, $2, $3, 'active')
       RETURNING id, full_name, email, preferred_state, email_verified, created_at`,
      [fullName, email, passwordHash]
    );

    const user = rows[0];
    const token = await createDbSession(req, 'user', user.id);
    setSessionCookie(res, token);

    res.status(201).json({
      user: {
        id: user.id,
        principalType: 'user',
        role: 'user',
        fullName: user.full_name,
        email: user.email,
        preferredState: user.preferred_state,
        emailVerified: user.email_verified,
        createdAt: user.created_at,
        savedJobIds: [],
      },
    });
  })
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateRequest(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;

    const { rows } = await pool.query<{
      id: string;
      full_name: string;
      email: string;
      password_hash: string;
      status: string;
      preferred_state: string | null;
      email_verified: boolean;
      created_at: string;
    }>(
      `SELECT id, full_name, email, password_hash, status, preferred_state, email_verified, created_at
       FROM users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email]
    );

    const user = rows[0];
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (user.status !== 'active') {
      throw new AppError(
        403,
        'ACCOUNT_SUSPENDED',
        'This account has been suspended. Please contact support.'
      );
    }

    await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);

    const token = await createDbSession(req, 'user', user.id);
    setSessionCookie(res, token);

    const savedIdsRes = await pool.query<{ job_id: string }>(
      'SELECT job_id FROM saved_jobs WHERE user_id = $1',
      [user.id]
    );

    res.json({
      user: {
        id: user.id,
        principalType: 'user',
        role: 'user',
        fullName: user.full_name,
        email: user.email,
        preferredState: user.preferred_state,
        emailVerified: user.email_verified,
        createdAt: user.created_at,
        savedJobIds: savedIdsRes.rows.map((r) => r.job_id),
      },
    });
  })
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[env.SESSION_COOKIE_NAME];
    if (token && typeof token === 'string') {
      await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]).catch(() => undefined);
    }
    clearSessionCookie(res);
    res.json({ message: 'Signed out successfully.' });
  })
);

authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
    const neutralMessage =
      'If an active account matches that email, a password reset link has been prepared.';

    const { rows } = await pool.query<{ id: string; status: string }>(
      'SELECT id, status FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    );

    const user = rows[0];
    let devResetUrl: string | undefined;

    if (user && user.status === 'active') {
      const rawToken = generateOpaqueToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      // Invalidate any previous unused tokens for this user
      await pool.query(
        'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
        [user.id]
      );
      await pool.query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, tokenHash, expiresAt]
      );

      const resetUrl = `${env.PUBLIC_SITE_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;

      if (isSmtpConfigured()) {
        try {
          await sendPasswordResetEmail(email, resetUrl);
          logger.info('Password reset email dispatched via SMTP.');
        } catch (mailError) {
          logger.error('Failed to send password reset email via SMTP', { error: mailError });
          if (env.NODE_ENV !== 'production') {
            devResetUrl = resetUrl;
          }
        }
      } else if (env.NODE_ENV !== 'production') {
        devResetUrl = resetUrl;
      } else {
        logger.warn('Password reset requested in production, but SMTP_HOST / SMTP_FROM are not configured.');
      }
    }

    res.json({
      message: neutralMessage,
      ...(devResetUrl ? { devResetUrl } : {}),
    });
  })
);

authRouter.post(
  '/reset-password',
  authRateLimiter,
  validateRequest(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body as z.infer<typeof resetPasswordSchema>;
    const tokenHash = hashToken(token);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query<{ id: string; user_id: string }>(
        `SELECT id, user_id
         FROM password_reset_tokens
         WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
         FOR UPDATE`,
        [tokenHash]
      );

      const resetRow = rows[0];
      if (!resetRow) {
        throw new AppError(400, 'INVALID_RESET_TOKEN', 'This reset link is invalid or has expired.');
      }

      const passwordHash = await hashPassword(newPassword);
      await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
        passwordHash,
        resetRow.user_id,
      ]);
      await client.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [
        resetRow.id,
      ]);
      // Revoke all existing sessions for security
      await client.query('DELETE FROM sessions WHERE user_id = $1', [resetRow.user_id]);

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    clearSessionCookie(res);
    res.json({ message: 'Your password has been reset. Please sign in with your new password.' });
  })
);
