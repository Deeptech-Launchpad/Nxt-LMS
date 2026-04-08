require('dotenv').config({ path: '../.env' });
const pool = require('../src/config/db');

async function updateDb() {
  const client = await pool.connect();
  try {
    console.log('🔄 Checking and applying database schema updates...');
    await client.query('BEGIN');

    // 1. Update Assessments Table
    await client.query(`ALTER TABLE assessments ADD COLUMN IF NOT EXISTS mcq_count INTEGER`);
    await client.query(`ALTER TABLE assessments ADD COLUMN IF NOT EXISTS desc_2m_count INTEGER`);
    await client.query(`ALTER TABLE assessments ADD COLUMN IF NOT EXISTS desc_5m_count INTEGER`);

    // 2. Update Questions Table
    await client.query(`ALTER TABLE questions ADD COLUMN IF NOT EXISTS subject VARCHAR(255)`);

    // 3. Update Submissions Table
    await client.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS total_marks INTEGER`);
    await client.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS obtained_marks NUMERIC(5,2)`);
    await client.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS time_taken_seconds INTEGER`);
    await client.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS answered_count INTEGER`);
    await client.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS not_attended_count INTEGER`);
    await client.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS sme_claimed_at TIMESTAMP`);
    await client.query(`ALTER TABLE submissions ADD COLUMN IF NOT EXISTS claimed_by_sme_id INTEGER REFERENCES users(id)`);

    await client.query('COMMIT');
    console.log('✅ Database schema updated successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Database update error:', err);
  } finally {
    client.release();
    pool.end();
  }
}

updateDb();
