require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function fixStuckProgress() {
  try {
    // Find submissions that are approved
    const approvals = await pool.query(`SELECT user_id, assessment_id FROM submissions WHERE status = 'approved'`);
    
    for (const app of approvals.rows) {
      // Find the course ID for this assessment
      const assessment = await pool.query(`SELECT course_id FROM assessments WHERE id = $1`, [app.assessment_id]);
      const currentCourseId = assessment.rows[0].course_id;

      // Find the batch 
      const batchResult = await pool.query(`
        SELECT batch_id FROM enrollments WHERE user_id = $1 LIMIT 1
      `, [app.user_id]);
      
      if(batchResult.rows.length === 0) continue;
      const batchId = batchResult.rows[0].batch_id;

      // Find the next course
      const nextCourse = await pool.query(`
        SELECT course_id FROM batch_courses
        WHERE batch_id = $1 AND order_number > (
          SELECT order_number FROM batch_courses WHERE batch_id = $1 AND course_id = $2
        )
        ORDER BY order_number ASC LIMIT 1
      `, [batchId, currentCourseId]);

      if (nextCourse.rows.length > 0) {
        console.log(`Unlocking course ${nextCourse.rows[0].course_id} for user ${app.user_id}`);
        await pool.query(
          `UPDATE progress 
           SET status = 'in_progress', started_at = NOW()
           WHERE user_id = $1 AND course_id = $2 AND batch_id = $3 AND status = 'pending'`,
          [app.user_id, nextCourse.rows[0].course_id, batchId]
        );
      }
    }
    console.log("Database patch completed.");
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

fixStuckProgress();
