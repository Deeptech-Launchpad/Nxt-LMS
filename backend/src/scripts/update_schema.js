require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function updateSchema() {
  const client = await pool.connect();
  try {
    console.log('🚀 Updating schema for descriptive questions...');
    
    await client.query(`
      ALTER TABLE questions 
      ADD COLUMN IF NOT EXISTS type VARCHAR(20) DEFAULT 'mcq';
    `);

    await client.query(`
      ALTER TABLE questions 
      ALTER COLUMN correct_answer DROP NOT NULL;
    `);

    console.log('✅ Schema updated successfully');
  } catch (err) {
    console.error('❌ Schema update error:', err);
  } finally {
    client.release();
    pool.end();
  }
}

updateSchema();
