/**
 * Migration: fix_marks_columns.js
 * Changes total_marks and obtained_marks columns in submissions
 * from INTEGER to NUMERIC(10,2) so that 0.5-mark questions are stored correctly.
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  const client = await pool.connect();
  try {
    console.log('Starting migration: fix_marks_columns...');
    await client.query('BEGIN');

    // Alter total_marks: INTEGER → NUMERIC(10,2)
    await client.query(`
      ALTER TABLE submissions
        ALTER COLUMN total_marks   TYPE NUMERIC(10,2) USING total_marks::NUMERIC,
        ALTER COLUMN obtained_marks TYPE NUMERIC(10,2) USING obtained_marks::NUMERIC,
        ALTER COLUMN mcq_score      TYPE NUMERIC(10,2) USING mcq_score::NUMERIC
    `);
    console.log('✅ submissions.total_marks    → NUMERIC(10,2)');
    console.log('✅ submissions.obtained_marks → NUMERIC(10,2)');
    console.log('✅ submissions.mcq_score      → NUMERIC(10,2)');

    // Also fix the questions table marks column if it is still integer
    await client.query(`
      ALTER TABLE questions
        ALTER COLUMN marks TYPE NUMERIC(10,2) USING marks::NUMERIC
    `);
    console.log('✅ questions.marks            → NUMERIC(10,2)');

    await client.query('COMMIT');
    console.log('\n✅ Migration complete. All mark columns now accept decimals.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
