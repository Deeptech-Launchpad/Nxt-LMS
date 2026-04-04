require('dotenv').config({ path: '../../.env' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`
});

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🚀 Adding answered_count and not_attended_count to submissions table...');
    
    await client.query(`
      ALTER TABLE submissions 
      ADD COLUMN IF NOT EXISTS answered_count INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS not_attended_count INTEGER DEFAULT 0;
    `);

    console.log('✅ Columns added successfully.');
  } catch (err) {
    console.error('❌ Migration error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
