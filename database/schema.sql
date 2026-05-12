-- HanerAI Database Schema
-- Safe to re-run: all statements are idempotent

-- ── Tables ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  username       VARCHAR(50)  UNIQUE NOT NULL,
  name           VARCHAR(100) NOT NULL,
  bio            TEXT,
  photo          VARCHAR(500),
  title          VARCHAR(100),
  email          VARCHAR(255) UNIQUE,
  password_hash  VARCHAR(255),
  created_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add auth columns to pre-existing databases that ran the old schema
ALTER TABLE users ADD COLUMN IF NOT EXISTS email         VARCHAR(255) UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);

-- Add status and verified columns (idempotent)
ALTER TABLE users ADD COLUMN IF NOT EXISTS status   VARCHAR(20) NOT NULL DEFAULT 'offline'
  CHECK (status IN ('online', 'offline', 'busy'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS availability (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week  SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sun, 6=Sat
  start_time   TIME     NOT NULL,
  end_time     TIME     NOT NULL,
  CONSTRAINT valid_time_range CHECK (start_time < end_time),
  -- One time-range per day per user; prevents duplicate seed rows
  CONSTRAINT unique_user_day UNIQUE (user_id, day_of_week)
);

CREATE TABLE IF NOT EXISTS bookings (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visitor_name   VARCHAR(100) NOT NULL,
  visitor_email  VARCHAR(255) NOT NULL,
  date           DATE         NOT NULL,
  time           TIME         NOT NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  created_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── Indexes ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS calls (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_id      VARCHAR(100) UNIQUE NOT NULL,
  caller_name  VARCHAR(100) NOT NULL,
  caller_email VARCHAR(255),
  status       VARCHAR(20)  NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'active', 'ended', 'declined')),
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── Indexes ───────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_users_username       ON users(username);
CREATE INDEX IF NOT EXISTS idx_availability_user_id ON availability(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_date   ON bookings(user_id, date);
CREATE INDEX IF NOT EXISTS idx_calls_room_id        ON calls(room_id);
CREATE INDEX IF NOT EXISTS idx_calls_user_id        ON calls(user_id);

-- ── Seed data (@johndoe) ─────────────────────────────────────────────────

INSERT INTO users (username, name, bio, photo, title) VALUES (
  'johndoe',
  'John Doe',
  'Product designer and UX consultant with 8 years of experience helping startups build beautiful products.',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=johndoe',
  'Product Designer'
)
ON CONFLICT (username) DO NOTHING;

-- Mon–Fri 9 AM – 5 PM.  UNIQUE constraint makes this idempotent.
INSERT INTO availability (user_id, day_of_week, start_time, end_time)
SELECT u.id, t.day, '09:00', '17:00'
FROM   users u
CROSS JOIN (VALUES (1),(2),(3),(4),(5)) AS t(day)
WHERE  u.username = 'johndoe'
ON CONFLICT ON CONSTRAINT unique_user_day DO NOTHING;
