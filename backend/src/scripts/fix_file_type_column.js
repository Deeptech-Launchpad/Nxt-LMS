/**
 * Fix: Expand file_type column from VARCHAR(50) to VARCHAR(255)
 * Reason: PPTX/DOCX MIME types exceed 50 chars (e.g. 73 chars for pptx)
 * Safe to run multiple times — does NOT affect existing data.
 * Run on server: node src/scripts/fix_file_type_column.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function fix() {
  const client = await pool.connect();
  try {
    console.log('🚀 Expanding file_type column to VARCHAR(255)...');
    await client.query(`
      ALTER TABLE courses ALTER COLUMN file_type TYPE VARCHAR(255);
    `);
    console.log('✅ Done! courses.file_type is now VARCHAR(255)');
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    client.release();
    pool.end();
  }
}

fix();
