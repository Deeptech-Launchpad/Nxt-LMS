const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Auto-create otps table if not exists
const initDb = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS otps (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        otp VARCHAR(6) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_otps_email ON otps(email);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS mcq_score NUMERIC(5,2);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS total_marks NUMERIC(5,2);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS obtained_marks NUMERIC(5,2);
      ALTER TABLE assessments ADD COLUMN IF NOT EXISTS mcq_count INTEGER DEFAULT NULL;
      ALTER TABLE assessments ADD COLUMN IF NOT EXISTS descriptive_count INTEGER DEFAULT NULL;
      ALTER TABLE assessments ADD COLUMN IF NOT EXISTS desc_2m_count INTEGER DEFAULT NULL;
      ALTER TABLE assessments ADD COLUMN IF NOT EXISTS desc_5m_count INTEGER DEFAULT NULL;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS sme_claimed_at TIMESTAMP DEFAULT NULL;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS claimed_by_sme_id INTEGER DEFAULT NULL;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS trainer_claimed_at TIMESTAMP DEFAULT NULL;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS claimed_by_trainer_id INTEGER DEFAULT NULL;
    `);
    console.log('✅ OTP table initialized');
  } catch (err) {
    console.error('❌ Database initialization error:', err);
  }
};

initDb();

pool.on('connect', () => {
  console.log('✅ PostgreSQL connected');
});

pool.on('error', (err) => {
  console.error('❌ PostgreSQL error:', err);
});

module.exports = pool;
