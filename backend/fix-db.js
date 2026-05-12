// One-shot DB fix: adds missing columns + upserts the ather user
// Run with: node fix-db.js
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS status
        VARCHAR(20) NOT NULL DEFAULT 'offline'
        CHECK (status IN ('online', 'offline', 'busy'));
    `);
    console.log('✓ status column ready');

    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS verified
        BOOLEAN NOT NULL DEFAULT false;
    `);
    console.log('✓ verified column ready');

    await client.query(`
      INSERT INTO users (username, name, bio, title, status, verified)
      VALUES ($1, $2, $3, $4, 'online', true)
      ON CONFLICT (username) DO UPDATE
        SET status = 'online', verified = true,
            name   = EXCLUDED.name,
            bio    = EXCLUDED.bio,
            title  = EXCLUDED.title;
    `, [
      'ather',
      'Ather',
      'Building HanerAI — AI-powered scheduling for modern teams.',
      'Founder, HanerAI',
    ]);
    console.log('✓ ather user upserted');

    const { rows } = await client.query(
      `SELECT id, username, name, status, verified FROM users WHERE username = 'ather'`
    );
    console.log('✓ verified in DB:', rows[0]);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(err => { console.error('✗ Failed:', err.message); process.exit(1); });
