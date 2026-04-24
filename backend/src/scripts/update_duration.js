require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function updateDuration() {
  const client = await pool.connect();
  try {
    console.log('🚀 Updating duration for existing assessments...');
    
    await client.query(`
      UPDATE assessments 
      SET duration_minutes = 45;
    `);

    console.log('✅ Duration updated to 45 minutes successfully for all existing assessments.');
  } catch (err) {
    console.error('❌ Schema update error:', err);
  } finally {
    client.release();
    pool.end();
  }
}

updateDuration();
