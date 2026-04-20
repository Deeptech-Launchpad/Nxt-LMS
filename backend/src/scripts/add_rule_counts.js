require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function updateSchema() {
  const client = await pool.connect();
  try {
    console.log('🚀 Updating schema for assessment rule counts...');
    
    await client.query(`
      ALTER TABLE assessments 
      ADD COLUMN IF NOT EXISTS rule_counts JSONB DEFAULT '{}';
    `);

    console.log('✅ rule_counts column added to assessments successfully');
  } catch (err) {
    console.error('❌ Schema update error:', err);
  } finally {
    client.release();
    pool.end();
  }
}

updateSchema();
