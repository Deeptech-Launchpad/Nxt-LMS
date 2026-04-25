require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function cleanSubmission() {
  const client = await pool.connect();
  try {
    console.log('🧹 Starting targeted cleanup...');

    // Find the ID of the Assessment
    const assessmentQuery = await client.query(
      `SELECT id, title FROM assessments WHERE title ILIKE '%CORDLESS CABLE AND WIRE CUTTER Assessment%'`
    );

    if (assessmentQuery.rows.length === 0) {
      console.log('❌ Could not find the CORDLESS CABLE assessment.');
      return;
    }
    const assessmentId = assessmentQuery.rows[0].id;

    // Find User ID
    const userQuery = await client.query(
      `SELECT id, email FROM users WHERE email = 'dtlpsanjana@gmail.com'`
    );

    if (userQuery.rows.length === 0) {
      console.log('❌ Could not find user dtlpsanjana@gmail.com.');
      return;
    }
    const userId = userQuery.rows[0].id;

    console.log(`✅ Found Assessment: "${assessmentQuery.rows[0].title}"`);
    console.log(`✅ Found User: dtlpsanjana@gmail.com`);

    // Delete submission
    const deleteQuery = await client.query(
      `DELETE FROM submissions 
       WHERE assessment_id = $1 
         AND user_id = $2
         AND status = 'pending'
       RETURNING id`,
      [assessmentId, userId]
    );

    console.log(`\n🗑️  Successfully deleted ${deleteQuery.rowCount} submission(s) for dtlpsanjana@gmail.com.`);
    
  } catch (err) {
    console.error('❌ Error during cleanup:', err.message);
  } finally {
    client.release();
    pool.end();
  }
}

cleanSubmission();
