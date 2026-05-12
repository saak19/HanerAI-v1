import { Router, Request, Response } from 'express';
import { Server } from 'socket.io';
import pool from '../db/client';
import { requireAuth } from '../middleware/auth';
import { sendBookingConfirmation } from '../lib/email';

export default function createBookingsRouter(io: Server) {
  const router = Router();

  // POST /api/bookings
  router.post('/', async (req: Request, res: Response) => {
    try {
      const { username, visitor_name, visitor_email, date, time } = req.body as {
        username:      string;
        visitor_name:  string;
        visitor_email: string;
        date:          string;
        time:          string;
      };

      if (!username || !visitor_name || !visitor_email || !date || !time) {
        return res.status(400).json({ error: 'All fields are required' });
      }

      const userResult = await pool.query(
        'SELECT id, name, email FROM users WHERE username = $1',
        [username],
      );
      if (userResult.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      const { id: userId, name: ownerName, email: ownerEmail } = userResult.rows[0] as { id: number; name: string; email: string };

      // Double-booking guard
      const conflict = await pool.query(
        `SELECT id FROM bookings
         WHERE user_id = $1 AND date = $2 AND time = $3 AND status != 'cancelled'`,
        [userId, date, time],
      );
      if (conflict.rows.length > 0) {
        return res.status(409).json({ error: 'This time slot is already booked' });
      }

      const result = await pool.query(
        `INSERT INTO bookings (user_id, visitor_name, visitor_email, date, time, status)
         VALUES ($1, $2, $3, $4, $5, 'pending')
         RETURNING id, user_id, visitor_name, visitor_email, date, time, status, created_at`,
        [userId, visitor_name, visitor_email, date, time],
      );
      const booking = result.rows[0];

      // Notify owner in real-time
      io.to(`dashboard:${username}`).emit('new-booking', {
        id:           booking.id,
        visitorName:  visitor_name,
        visitorEmail: visitor_email,
        date,
        time,
        ownerName,
      });

      // Confirmation email — never block the response
      sendBookingConfirmation({
        visitorName:   visitor_name,
        visitorEmail:  visitor_email,
        ownerName,
        ownerEmail,
        ownerUsername: username,
        date,
        time,
      }).catch(() => null);

      res.status(201).json(booking);
    } catch (error) {
      console.error('[Bookings] POST error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // GET /api/bookings/slots?userId=X&date=Y
  // Returns the time strings already booked for that date so the UI can grey them out.
  router.get('/slots', async (req: Request, res: Response) => {
    try {
      const userId = parseInt(req.query.userId as string, 10);
      const date   = req.query.date as string;

      if (!userId || isNaN(userId) || !date) {
        return res.status(400).json({ error: 'userId and date are required' });
      }

      const result = await pool.query(
        `SELECT time FROM bookings
         WHERE user_id = $1 AND date = $2 AND status != 'cancelled'`,
        [userId, date],
      );

      res.json((result.rows as { time: string }[]).map(r => r.time));
    } catch (error) {
      console.error('[Bookings] GET /slots error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // PATCH /api/bookings/:id/status  (owner only)
  router.patch('/:id/status', requireAuth, async (req: Request, res: Response) => {
    try {
      const id     = parseInt(req.params.id, 10);
      const { status } = req.body as { status: string };

      const valid = ['pending', 'confirmed', 'cancelled'];
      if (!status || !valid.includes(status)) {
        return res.status(400).json({ error: `status must be one of: ${valid.join(', ')}` });
      }

      const result = await pool.query(
        `UPDATE bookings SET status = $1
         WHERE id = $2 AND user_id = $3
         RETURNING id, user_id, visitor_name, visitor_email, date, time, status, created_at`,
        [status, id, req.user!.id],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Booking not found' });
      }

      res.json(result.rows[0]);
    } catch (error) {
      console.error('[Bookings] PATCH status error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
