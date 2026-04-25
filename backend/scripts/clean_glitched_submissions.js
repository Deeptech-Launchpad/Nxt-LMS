require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function cleanSubmissions() {
  const client = await pool.connect();
  try {
    console.log('🧹 Starting cleanup of glitched submissions...');

    // Find the ID of the Assessment
    const assessmentQuery = await client.query(
      `SELECT id, title FROM assessments WHERE title ILIKE '%ACRYLIC BASED SPRAY PAINTS Assessment%'`
    );

    if (assessmentQuery.rows.length === 0) {
      console.log('❌ Could not find an assessment with that name.');
      return;
    }

    const assessmentId = assessmentQuery.rows[0].id;
    console.log(`✅ Found Assessment: "${assessmentQuery.rows[0].title}" (ID: ${assessmentId})`);

    // Delete pending submissions for this assessment
    const deleteQuery = await client.query(
      `DELETE FROM submissions 
       WHERE assessment_id = $1 
         AND status = 'pending'
       RETURNING id, user_id`,
      [assessmentId]
    );

    console.log(`\n🗑️  Successfully deleted ${deleteQuery.rowCount} glitched submission(s).`);
    
    if (deleteQuery.rowCount > 0) {
      console.log('These learners can now retake the assessment as if nothing happened.');
    } else {
      console.log('No pending submissions were found for this assessment.');
    }

  } catch (err) {
    console.error('❌ Error during cleanup:', err.message);
  } finally {
    client.release();
    pool.end();
  }
}

cleanSubmissions();
