import cron from 'node-cron';
import pool from '../db/client';
import { sendWeeklyReport, WeeklyReportData } from '../lib/email';

// ── date helpers ───────────────────────────────────────────────────────────────

function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Returns the start of the Monday that begins the ISO week containing `d`. */
function lastMondayUTC(from: Date): Date {
  const d = startOfDay(from);
  const dow = d.getUTCDay(); // 0=Sun … 6=Sat
  const daysBack = dow === 0 ? 6 : dow - 1;
  d.setUTCDate(d.getUTCDate() - daysBack);
  return d;
}

function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setUTCDate(copy.getUTCDate() + n);
  return copy;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(d: Date): string {
  return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function pctChange(curr: number, prev: number): number {
  if (prev === 0) return curr > 0 ? 100 : 0;
  return Math.round(((curr - prev) / prev) * 100);
}

// ── per-user stats ─────────────────────────────────────────────────────────────

interface WeekStats {
  visits:     number;
  clicks:     number;
  bookings:   number;
  topDay:     string | null; // e.g. "Wednesday"
}

async function fetchWeekStats(userId: number, from: Date, to: Date): Promise<WeekStats> {
  const [visitsRes, clicksRes, bookingsRes, topDayRes] = await Promise.all([

    pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM card_visits
       WHERE user_id = $1 AND visited_at >= $2 AND visited_at < $3`,
      [userId, from, to],
    ),

    pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM button_clicks
       WHERE user_id = $1 AND clicked_at >= $2 AND clicked_at < $3`,
      [userId, from, to],
    ),

    pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM bookings
       WHERE user_id = $1 AND status = 'confirmed'
         AND created_at >= $2 AND created_at < $3`,
      [userId, from, to],
    ),

    // Most common booking day-of-week in this window
    pool.query<{ dow: number; cnt: number }>(
      `SELECT EXTRACT(DOW FROM date::date)::int AS dow, COUNT(*)::int AS cnt
       FROM bookings
       WHERE user_id = $1 AND status = 'confirmed'
         AND created_at >= $2 AND created_at < $3
       GROUP BY dow ORDER BY cnt DESC LIMIT 1`,
      [userId, from, to],
    ),
  ]);

  return {
    visits:   visitsRes.rows[0]?.total  ?? 0,
    clicks:   clicksRes.rows[0]?.total  ?? 0,
    bookings: bookingsRes.rows[0]?.total ?? 0,
    topDay:   topDayRes.rows[0] ? DAY_NAMES[topDayRes.rows[0].dow] ?? null : null,
  };
}

// ── main runner ────────────────────────────────────────────────────────────────

export async function runWeeklyReport(): Promise<void> {
  const now  = new Date();

  // "Last week" = the completed Mon–Sun before today
  const thisWeekMonday = lastMondayUTC(now);          // Mon 00:00 UTC of *current* week
  const prevWeekStart  = addDays(thisWeekMonday, -7); // Mon 00:00 UTC of last week
  const prevWeekEnd    = thisWeekMonday;               // exclusive upper bound

  const weekLabel = `${fmtDate(prevWeekStart)} – ${fmtDate(addDays(prevWeekEnd, -1))}`;

  // Fetch all verified users with an email
  const { rows: users } = await pool.query<{
    id: number; name: string; email: string; username: string;
  }>(
    `SELECT id, name, email, username FROM users
     WHERE verified = true AND email IS NOT NULL
     ORDER BY id`,
  );

  console.log(`[WeeklyReport] Running for ${users.length} users — week of ${weekLabel}`);

  let sent = 0;
  let failed = 0;

  for (const user of users) {
    try {
      const [curr, prev] = await Promise.all([
        fetchWeekStats(user.id, prevWeekStart, prevWeekEnd),
        fetchWeekStats(user.id, addDays(prevWeekStart, -7), prevWeekStart),
      ]);

      const conversion = curr.visits > 0
        ? Math.round((curr.clicks / curr.visits) * 100)
        : 0;
      const prevConversion = prev.visits > 0
        ? Math.round((prev.clicks / prev.visits) * 100)
        : 0;

      const data: WeeklyReportData = {
        name:            user.name,
        email:           user.email,
        username:        user.username,
        weekLabel,
        visits:          curr.visits,
        clicks:          curr.clicks,
        conversion,
        bookings:        curr.bookings,
        visitsDelta:     pctChange(curr.visits,   prev.visits),
        clicksDelta:     pctChange(curr.clicks,   prev.clicks),
        conversionDelta: pctChange(conversion,    prevConversion),
        bookingsDelta:   pctChange(curr.bookings, prev.bookings),
        topBookingDay:   curr.topDay,
      };

      await sendWeeklyReport(data);
      sent++;
    } catch (err) {
      console.error(`[WeeklyReport] Failed for user ${user.id} (${user.email}):`, err);
      failed++;
    }
  }

  console.log(`[WeeklyReport] Done — ${sent} sent, ${failed} failed`);
}

// ── cron registration ──────────────────────────────────────────────────────────

export function registerWeeklyReportJob(): void {
  // Every Monday at 09:00 server time
  cron.schedule('0 9 * * 1', () => {
    console.log('[WeeklyReport] Cron triggered');
    runWeeklyReport().catch(err =>
      console.error('[WeeklyReport] Unhandled error in cron run:', err),
    );
  });
  console.log('[WeeklyReport] Cron job registered — runs every Monday 09:00');
}
