import { Router, Request, Response } from 'express';
import pool from '../db/client';

const router = Router();

// GET /api/profile/:username
router.get('/:username', async (req: Request, res: Response) => {
  try {
    const { username } = req.params;

    const result = await pool.query(
      `SELECT id, username, name, bio, photo, title, status, verified, created_at
       FROM users
       WHERE username = $1`,
      [username],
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

export default router;
