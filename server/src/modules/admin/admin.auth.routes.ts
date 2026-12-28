import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { generateOpaqueToken, hashToken, verifyPassword } from '../../utils/password.js';

export const adminAuthRouter = Router();

const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(255),
  password: z.string().min(1, 'Password is required.').max(128),
});

// Separate admin authentication endpoint — strictly checks admin_users table.
adminAuthRouter.post(
  '/login',
  authRateLimiter,
  validateRequest(adminLoginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof adminLoginSchema>;

    const { rows } = await pool.query<{
      id: string;
      full_name: string;
      email: string;
      password_hash: string;
      role: 'editor' | 'admin' | 'super_admin';
      is_active: boolean;
    }>(
      `SELECT id, full_name, email, password_hash, role, is_active
       FROM admin_users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email]
    );

    const admin = rows[0];
    if (!admin || !(await verifyPassword(password, admin.password_hash))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid administrator credentials.');
    }

    if (!admin.is_active) {
      throw new AppError(403, 'ADMIN_DISABLED', 'This administrator account is disabled.');
    }

    await pool.query('UPDATE admin_users SET last_login_at = NOW() WHERE id = $1', [admin.id]);

    const token = generateOpaqueToken(32);
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // Shorter 24h admin TTL
    const userAgent = typeof req.headers['user-agent'] === 'string'
      ? req.headers['user-agent'].slice(0, 80)
      : null;

    await pool.query(
      `INSERT INTO sessions (token_hash, principal_type, admin_user_id, ip_address, user_agent, expires_at)
       VALUES ($1, 'admin', $2, $3::inet, $4, $5)`,
      [tokenHash, admin.id, req.ip || null, userAgent, expiresAt]
    );

    res.cookie(env.SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: 24 * 60 * 60 * 1000,
    });

    res.json({
      user: {
        id: admin.id,
        principalType: 'admin',
        role: admin.role,
        fullName: admin.full_name,
        email: admin.email,
        preferredState: null,
        emailVerified: true,
        savedJobIds: [],
      },
    });
  })
);
