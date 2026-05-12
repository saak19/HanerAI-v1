import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import pool from '../db/client';
import { requireAuth } from '../middleware/auth';

const uploadsDir = path.join(__dirname, '../../public/uploads/avatars');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (req, _file, cb) => cb(null, `${(req as Request).user!.id}_${Date.now()}.jpg`),
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPEG, PNG, and WEBP images are allowed'));
  },
});

const router = Router();

// All routes here require authentication
router.use(requireAuth);

// GET /api/me/profile
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, username, name, email, bio, photo, title, status, verified, created_at
       FROM users WHERE id = $1`,
      [req.user!.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/me/profile
router.patch('/profile', async (req: Request, res: Response) => {
  try {
    const { name, bio, title, photo } = req.body as {
      name?: string;
      bio?: string;
      title?: string;
      photo?: string;
    };

    const result = await pool.query(
      `UPDATE users
       SET
         name  = COALESCE($1, name),
         bio   = COALESCE($2, bio),
         title = COALESCE($3, title),
         photo = COALESCE($4, photo)
       WHERE id = $5
       RETURNING id, username, name, email, bio, photo, title, status, verified, created_at`,
      [name ?? null, bio ?? null, title ?? null, photo ?? null, req.user!.id],
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/me/bookings — all bookings for the authenticated user
router.get('/bookings', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, visitor_name, visitor_email, date, time, status, created_at
       FROM bookings
       WHERE user_id = $1
       ORDER BY date ASC, time ASC`,
      [req.user!.id],
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/me/status — update online/offline/busy presence
router.patch('/status', async (req: Request, res: Response) => {
  try {
    const { status } = req.body as { status?: string };
    const allowed = ['online', 'offline', 'busy'];
    if (!status || !allowed.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
    }

    await pool.query(
      `UPDATE users SET status = $1 WHERE id = $2`,
      [status, req.user!.id],
    );

    res.json({ status });
  } catch (error) {
    console.error('Error updating status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/me/photo — upload a new profile photo
router.post(
  '/photo',
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('photo')(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File too large — max 5 MB' : err.message;
        return res.status(400).json({ error: msg });
      }
      if (err) return res.status(400).json({ error: (err as Error).message });
      next();
    });
  },
  async (req: Request, res: Response) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'No file received' });
      const relPath = `/uploads/avatars/${req.file.filename}`;
      await pool.query('UPDATE users SET photo = $1 WHERE id = $2', [relPath, req.user!.id]);
      res.json({ url: relPath });
    } catch (error) {
      console.error('Error saving photo:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  },
);

// GET /api/me/availability
router.get('/availability', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, day_of_week, start_time, end_time
       FROM availability WHERE user_id = $1
       ORDER BY day_of_week, start_time`,
      [req.user!.id],
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching availability:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/me/availability — replaces all slots atomically
router.put('/availability', async (req: Request, res: Response) => {
  const slots = req.body?.slots;
  if (!Array.isArray(slots)) {
    return res.status(400).json({ error: 'slots must be an array' });
  }

  const timeRe = /^\d{2}:\d{2}$/;
  const valid = (slots as unknown[]).filter((s): s is { day_of_week: number; start_time: string; end_time: string } =>
    s !== null &&
    typeof s === 'object' &&
    typeof (s as Record<string, unknown>).day_of_week === 'number' &&
    ((s as Record<string, unknown>).day_of_week as number) >= 0 &&
    ((s as Record<string, unknown>).day_of_week as number) <= 6 &&
    timeRe.test(String((s as Record<string, unknown>).start_time)) &&
    timeRe.test(String((s as Record<string, unknown>).end_time)),
  );

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM availability WHERE user_id = $1', [req.user!.id]);
    for (const slot of valid) {
      await client.query(
        `INSERT INTO availability (user_id, day_of_week, start_time, end_time)
         VALUES ($1, $2, $3, $4)`,
        [req.user!.id, slot.day_of_week, slot.start_time, slot.end_time],
      );
    }
    await client.query('COMMIT');
    const result = await client.query(
      `SELECT id, day_of_week, start_time, end_time
       FROM availability WHERE user_id = $1
       ORDER BY day_of_week, start_time`,
      [req.user!.id],
    );
    res.json(result.rows);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error saving availability:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// GET /api/me/calls — call history for the authenticated user
router.get('/calls', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, room_id, caller_name, caller_email, status,
              started_at, ended_at, duration_seconds, created_at
       FROM calls
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user!.id],
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching call history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
