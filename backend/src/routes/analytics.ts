import { Router } from 'express';
import pool from '../db/client';
import { requireAuth } from '../middleware/auth';

const router = Router();

async function ensureTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS card_visits (
      id         SERIAL PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      referrer   TEXT
    );
    CREATE TABLE IF NOT EXISTS button_clicks (
      id          SERIAL PRIMARY KEY,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      button_type TEXT NOT NULL DEFAULT 'book',
      clicked_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_card_visits_user   ON card_visits(user_id);
    CREATE INDEX IF NOT EXISTS idx_card_visits_time   ON card_visits(visited_at);
    CREATE INDEX IF NOT EXISTS idx_button_clicks_user ON button_clicks(user_id);
  `);
}

ensureTables().catch(err =>
  console.error('[Analytics] Table setup failed:', err),
);

// POST /api/analytics/visit/:username — public
router.post('/visit/:username', async (req, res) => {
  const { username } = req.params;
  const referrer =
    typeof req.body?.referrer === 'string'
      ? req.body.referrer.slice(0, 500)
      : null;

  try {
    const { rows } = await pool.query(
      'SELECT id FROM users WHERE username = $1',
      [username],
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });

    await pool.query(
      'INSERT INTO card_visits (user_id, referrer) VALUES ($1, $2)',
      [rows[0].id, referrer],
    );
    res.status(204).end();
  } catch (err) {
    console.error('[Analytics] visit error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/analytics/click/:username — public
router.post('/click/:username', async (req, res) => {
  const { username } = req.params;
  const buttonType =
    typeof req.body?.button_type === 'string'
      ? req.body.button_type.slice(0, 50)
      : 'book';

  try {
    const { rows } = await pool.query(
      'SELECT id FROM users WHERE username = $1',
      [username],
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });

    await pool.query(
      'INSERT INTO button_clicks (user_id, button_type) VALUES ($1, $2)',
      [rows[0].id, buttonType],
    );
    res.status(204).end();
  } catch (err) {
    console.error('[Analytics] click error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/analytics/summary — auth required
router.get('/summary', requireAuth, async (req, res) => {
  const userId = req.user!.id;

  try {
    const [visitsRes, clicksRes, upcomingRes, dailyRes] = await Promise.all([
      pool.query(
        'SELECT COUNT(*)::int AS total FROM card_visits WHERE user_id = $1',
        [userId],
      ),
      pool.query(
        'SELECT COUNT(*)::int AS total FROM button_clicks WHERE user_id = $1',
        [userId],
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total
         FROM bookings
         WHERE user_id = $1
           AND status != 'cancelled'
           AND date >= CURRENT_DATE`,
        [userId],
      ),
      pool.query(
        `SELECT
           TO_CHAR(day, 'YYYY-MM-DD') AS date,
           COALESCE(COUNT(cv.id), 0)::int AS visits
         FROM generate_series(
           CURRENT_DATE - INTERVAL '6 days',
           CURRENT_DATE,
           INTERVAL '1 day'
         ) AS day
         LEFT JOIN card_visits cv
           ON  cv.user_id = $1
           AND DATE_TRUNC('day', cv.visited_at AT TIME ZONE 'UTC') = day
         GROUP BY day
         ORDER BY day`,
        [userId],
      ),
    ]);

    const totalVisits = visitsRes.rows[0].total;
    const totalClicks = clicksRes.rows[0].total;
    const conversionRate =
      totalVisits > 0
        ? Math.round((totalClicks / totalVisits) * 100)
        : 0;

    res.json({
      total_visits:      totalVisits,
      total_clicks:      totalClicks,
      conversion_rate:   conversionRate,
      upcoming_bookings: upcomingRes.rows[0].total,
      daily_visits:      dailyRes.rows,
    });
  } catch (err) {
    console.error('[Analytics] summary error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
