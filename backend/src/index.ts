import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { createServer } from 'http';
import { Server } from 'socket.io';

import profileRoutes        from './routes/profile';
import availabilityRoutes   from './routes/availability';
import createBookingsRouter from './routes/bookings';
import callRoutes           from './routes/calls';
import authRoutes           from './routes/auth';
import meRoutes             from './routes/me';
import analyticsRoutes      from './routes/analytics';
import { initSocket }       from './socket';
import { registerWeeklyReportJob, runWeeklyReport } from './jobs/weeklyReport';

dotenv.config();

const app  = express();
const PORT = process.env.PORT ?? 3001;

const allowedOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
app.use(
  cors({
    origin: allowedOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  }),
);
app.options('*', cors());
app.use(express.json());
app.use(cookieParser());
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

// Create http server + Socket.io BEFORE mounting routes so io can be
// passed into the bookings router for real-time owner notifications.
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

initSocket(io);

// Routes
app.use('/api/auth',         authRoutes);
app.use('/api/me',           meRoutes);
app.use('/api/profile',      profileRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/bookings',     createBookingsRouter(io));
app.use('/api/calls',        callRoutes);
app.use('/api/analytics',   analyticsRoutes);

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Admin: manually trigger the weekly report (for testing)
app.post('/api/admin/send-weekly-report', async (_req, res) => {
  try {
    console.log('[Admin] Manual weekly report trigger');
    runWeeklyReport().catch(err =>
      console.error('[Admin] Weekly report run error:', err),
    );
    res.json({ ok: true, message: 'Weekly report job started — check server logs for progress' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to trigger report' });
  }
});

httpServer.listen(PORT, () => {
  console.log(`HanerAI API running on http://localhost:${PORT}`);
  registerWeeklyReportJob();
});

export default app;
