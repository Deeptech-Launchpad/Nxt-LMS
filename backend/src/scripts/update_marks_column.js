require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🚀 Changing marks column to NUMERIC in questions table...');

    await client.query(`
      ALTER TABLE questions 
      ALTER COLUMN marks TYPE NUMERIC(5,2);
    `);

    console.log('✅ Migration complete: marks column allows decimal values.');
  } catch (err) {
    console.error('❌ Migration failed:', err);
  } finally {
    client.release();
    pool.end();
  }
}

migrate();
