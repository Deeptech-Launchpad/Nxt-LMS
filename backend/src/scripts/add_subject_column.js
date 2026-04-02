require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🚀 Adding subject column to questions table...');

    await client.query(`
      ALTER TABLE questions
      ADD COLUMN IF NOT EXISTS subject VARCHAR(255) DEFAULT NULL;
    `);

    console.log('✅ Migration complete: subject column added to questions table');
  } catch (err) {
    console.error('❌ Migration failed:', err);
  } finally {
    client.release();
    pool.end();
  }
}

migrate();
