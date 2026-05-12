import { Router, Request, Response } from 'express';
import pool from '../db/client';

const router = Router();

// POST /api/calls — create a call session and return the room
router.post('/', async (req: Request, res: Response) => {
  console.log('[HanerAI] POST /api/calls — body:', JSON.stringify(req.body));
  try {
    const { username, caller_name, caller_email } = req.body as {
      username: string;
      caller_name: string;
      caller_email?: string;
    };

    if (!username || !caller_name) {
      return res.status(400).json({ error: 'username and caller_name are required' });
    }

    const userResult = await pool.query(
      'SELECT id FROM users WHERE username = $1',
      [username],
    );

    if (userResult.rows.length === 0) {
      console.log('[HanerAI] POST /api/calls — user not found:', username);
      return res.status(404).json({ error: 'User not found' });
    }

    const userId: number = userResult.rows[0].id;
    const roomId = `${username}-${Date.now()}`;

    const result = await pool.query(
      `INSERT INTO calls (user_id, room_id, caller_name, caller_email, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      [userId, roomId, caller_name, caller_email ?? null],
    );

    console.log('[HanerAI] POST /api/calls — created room_id:', roomId);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('[HanerAI] POST /api/calls — error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/calls/:roomId — fetch call session details
router.get('/:roomId', async (req: Request, res: Response) => {
  try {
    const { roomId } = req.params;
    const result = await pool.query(
      'SELECT * FROM calls WHERE room_id = $1',
      [roomId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Call not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('[HanerAI] GET /api/calls/:roomId — error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/calls/:roomId — update call status
router.patch('/:roomId', async (req: Request, res: Response) => {
  try {
    const { roomId } = req.params;
    const { status } = req.body as { status: string };

    const valid = ['pending', 'active', 'ended', 'declined'];
    if (!status || !valid.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${valid.join(', ')}` });
    }

    let query: string;
    let params: unknown[];

    if (status === 'active') {
      query  = 'UPDATE calls SET status = $1, started_at = NOW() WHERE room_id = $2 RETURNING *';
      params = [status, roomId];
    } else if (status === 'ended') {
      query  = `UPDATE calls
                SET status = $1,
                    ended_at = NOW(),
                    duration_seconds = CASE
                      WHEN started_at IS NOT NULL
                      THEN EXTRACT(EPOCH FROM (NOW() - started_at))::INTEGER
                      ELSE NULL
                    END
                WHERE room_id = $2 RETURNING *`;
      params = [status, roomId];
    } else {
      query  = 'UPDATE calls SET status = $1 WHERE room_id = $2 RETURNING *';
      params = [status, roomId];
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Call not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('[HanerAI] PATCH /api/calls/:roomId — error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
