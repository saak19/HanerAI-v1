import { Router, Request, Response } from 'express';
import pool from '../db/client';

const router = Router();

// GET /api/availability/:userId
router.get('/:userId', async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.userId, 10);

    if (isNaN(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const result = await pool.query(
      `SELECT id, user_id, day_of_week, start_time, end_time
       FROM availability
       WHERE user_id = $1
       ORDER BY day_of_week, start_time`,
      [userId],
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching availability:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
