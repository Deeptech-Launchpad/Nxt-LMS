const { Pool } = require('pg');
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false }
});

async function migrate() {
  try {
    await pool.query('ALTER TABLE submissions ADD COLUMN IF NOT EXISTS time_taken_seconds INTEGER DEFAULT NULL');
    console.log('✅ SUCCESS: time_taken_seconds column added to submissions table');
    
    // Also ensure the assessment duration_minutes is available in getSubmission
    const check = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name='submissions' AND column_name='time_taken_seconds'");
    console.log('✅ Column verified:', check.rows[0]?.column_name);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
  } finally {
    await pool.end();
  }
}

migrate();
