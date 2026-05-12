import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import pool from '../db/client';
import { requireAuth } from '../middleware/auth';
import { sendOtpEmail, sendPasswordResetEmail } from '../lib/email';

const router = Router();

const COOKIE_NAME = 'hanerai_token';
const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
};

function signToken(id: number, username: string, email: string): string {
  return jwt.sign({ id, username, email }, process.env.JWT_SECRET!, { expiresIn: '7d' });
}

// Auto-migrate: all auth tables
async function ensureTables(): Promise<void> {
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS email_verifications (
      id         SERIAL PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      otp        CHAR(6) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      verified   BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_ev_user_id ON email_verifications(user_id)`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id         SERIAL PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      otp        CHAR(6) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      used       BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_pr_user_id ON password_resets(user_id)`);
}

ensureTables().catch(err => console.error('[Auth] Table migration failed:', err));

async function issueOtp(userId: number): Promise<string> {
  const otp = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await pool.query(
    `DELETE FROM email_verifications WHERE user_id = $1 AND verified = false`,
    [userId],
  );
  await pool.query(
    `INSERT INTO email_verifications (user_id, otp, expires_at) VALUES ($1, $2, $3)`,
    [userId, otp, expiresAt],
  );
  return otp;
}

// POST /api/auth/signup
router.post('/signup', async (req: Request, res: Response) => {
  try {
    const { username, name, email, password } = req.body as {
      username?: string; name?: string; email?: string; password?: string;
    };

    if (!username || !name || !email || !password) {
      return res.status(400).json({ error: 'username, name, email, and password are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const existing = await pool.query(
      'SELECT username, email FROM users WHERE username = $1 OR email = $2',
      [username.toLowerCase(), email.toLowerCase()],
    );
    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      if (row.username === username.toLowerCase()) {
        return res.status(409).json({ error: 'Username already taken' });
      }
      return res.status(409).json({ error: 'Email already registered' });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (username, name, email, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, name, email`,
      [username.toLowerCase(), name, email.toLowerCase(), password_hash],
    );
    const user = result.rows[0];

    const otp = await issueOtp(user.id);
    await sendOtpEmail(user.email, user.name, otp);

    res.status(201).json({ requiresVerification: true, email: user.email });
  } catch (error) {
    console.error('Error in signup:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const result = await pool.query(
      'SELECT id, username, name, email, password_hash, verified FROM users WHERE email = $1',
      [email.toLowerCase()],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];

    if (!user.password_hash) {
      return res.status(401).json({ error: 'This account has no password set' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.verified) {
      const otp = await issueOtp(user.id);
      await sendOtpEmail(user.email, user.name, otp);
      return res.status(403).json({
        error: 'Please verify your email before logging in',
        requiresVerification: true,
        email: user.email,
      });
    }

    const token = signToken(user.id, user.username, user.email);
    res.cookie(COOKIE_NAME, token, COOKIE_OPTS);
    res.json({ user: { id: user.id, username: user.username, name: user.name, email: user.email } });
  } catch (error) {
    console.error('Error in login:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/verify
router.post('/verify', async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body as { email?: string; otp?: string };

    if (!email || !otp || otp.length !== 6) {
      return res.status(400).json({ error: 'email and a 6-digit otp are required' });
    }

    const userResult = await pool.query(
      'SELECT id, username, name, email FROM users WHERE email = $1',
      [email.toLowerCase()],
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const user = userResult.rows[0];

    const verResult = await pool.query(
      `SELECT id, expires_at FROM email_verifications
       WHERE user_id = $1 AND otp = $2 AND verified = false
       ORDER BY created_at DESC LIMIT 1`,
      [user.id, otp],
    );

    if (verResult.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid verification code' });
    }

    if (new Date(verResult.rows[0].expires_at) < new Date()) {
      return res.status(400).json({ error: 'Verification code has expired — request a new one' });
    }

    await pool.query(
      `UPDATE email_verifications SET verified = true WHERE id = $1`,
      [verResult.rows[0].id],
    );
    await pool.query(`UPDATE users SET verified = true WHERE id = $1`, [user.id]);

    const token = signToken(user.id, user.username, user.email);
    res.cookie(COOKIE_NAME, token, COOKIE_OPTS);
    res.json({ user: { id: user.id, username: user.username, name: user.name, email: user.email } });
  } catch (error) {
    console.error('Error in /verify:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/resend-otp
router.post('/resend-otp', async (req: Request, res: Response) => {
  try {
    const { email } = req.body as { email?: string };

    if (!email) {
      return res.status(400).json({ error: 'email is required' });
    }

    const result = await pool.query(
      'SELECT id, name, email, verified FROM users WHERE email = $1',
      [email.toLowerCase()],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const user = result.rows[0];
    if (user.verified) {
      return res.status(400).json({ error: 'Account already verified' });
    }

    // Rate-limit: block if an OTP was issued within the last 60 seconds
    const recent = await pool.query(
      `SELECT created_at FROM email_verifications
       WHERE user_id = $1 AND verified = false
       ORDER BY created_at DESC LIMIT 1`,
      [user.id],
    );
    if (recent.rows.length > 0) {
      const elapsed = Date.now() - new Date(recent.rows[0].created_at).getTime();
      if (elapsed < 60_000) {
        const wait = Math.ceil((60_000 - elapsed) / 1000);
        return res.status(429).json({ error: `Please wait ${wait}s before requesting a new code`, wait });
      }
    }

    const otp = await issueOtp(user.id);
    await sendOtpEmail(user.email, user.name, otp);

    res.json({ ok: true });
  } catch (error) {
    console.error('Error in /resend-otp:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email) return res.status(400).json({ error: 'email is required' });

    const result = await pool.query(
      'SELECT id, name, email FROM users WHERE email = $1',
      [email.toLowerCase()],
    );

    // Always respond OK to avoid leaking whether an email exists
    if (result.rows.length === 0) {
      return res.json({ ok: true });
    }
    const user = result.rows[0];

    // Rate-limit: one request per 60 seconds
    const recent = await pool.query(
      `SELECT created_at FROM password_resets WHERE user_id = $1 AND used = false
       ORDER BY created_at DESC LIMIT 1`,
      [user.id],
    );
    if (recent.rows.length > 0) {
      const elapsed = Date.now() - new Date(recent.rows[0].created_at).getTime();
      if (elapsed < 60_000) {
        const wait = Math.ceil((60_000 - elapsed) / 1000);
        return res.status(429).json({ error: `Please wait ${wait}s before requesting another code`, wait });
      }
    }

    const otp      = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await pool.query(
      `DELETE FROM password_resets WHERE user_id = $1 AND used = false`,
      [user.id],
    );
    await pool.query(
      `INSERT INTO password_resets (user_id, otp, expires_at) VALUES ($1, $2, $3)`,
      [user.id, otp, expiresAt],
    );

    await sendPasswordResetEmail(user.email, user.name, otp);

    res.json({ ok: true });
  } catch (error) {
    console.error('Error in /forgot-password:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const { email, otp, password } = req.body as {
      email?: string; otp?: string; password?: string;
    };

    if (!email || !otp || !password) {
      return res.status(400).json({ error: 'email, otp, and password are required' });
    }
    if (otp.length !== 6) {
      return res.status(400).json({ error: 'OTP must be 6 digits' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const userResult = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()],
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const userId = userResult.rows[0].id;

    const resetResult = await pool.query(
      `SELECT id, expires_at FROM password_resets
       WHERE user_id = $1 AND otp = $2 AND used = false
       ORDER BY created_at DESC LIMIT 1`,
      [userId, otp],
    );

    if (resetResult.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid reset code' });
    }
    if (new Date(resetResult.rows[0].expires_at) < new Date()) {
      return res.status(400).json({ error: 'Reset code has expired — request a new one' });
    }

    const password_hash = await bcrypt.hash(password, 12);

    await pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [password_hash, userId]);
    await pool.query(`UPDATE password_resets SET used = true WHERE id = $1`, [resetResult.rows[0].id]);

    res.json({ ok: true });
  } catch (error) {
    console.error('Error in /reset-password:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout
router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, username, name, email, bio, photo, title, created_at
       FROM users WHERE id = $1`,
      [req.user!.id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error in /me:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
