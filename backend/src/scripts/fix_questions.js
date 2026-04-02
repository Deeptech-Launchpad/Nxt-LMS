require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function fixDescriptiveQuestions() {
  const client = await pool.connect();
  try {
    console.log('🚀 Fixing existing descriptive questions...');
    
    const res = await client.query(`
      UPDATE questions 
      SET type = 'descriptive' 
      WHERE options::text = '[]' OR jsonb_array_length(options) = 0;
    `);

    console.log(`✅ Fixed ${res.rowCount} questions to be descriptive.`);
  } catch (err) {
    console.error('❌ Error fixing questions:', err);
  } finally {
    client.release();
    pool.end();
  }
}

fixDescriptiveQuestions();
