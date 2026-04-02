require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');
const { sendMail, templates } = require('../src/services/emailService');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function fixEnrollments() {
  try {
    // Get all batches
    const batches = await pool.query(`
      SELECT b.id, b.name, e.criteria_json 
      FROM batches b
      LEFT JOIN eligibility e ON b.id = e.batch_id
    `);

    console.log(`Checking ${batches.rows.length} batches for missing enrollments...\n`);
    
    for (const batch of batches.rows) {
      const { id: batchId, name: batchName, criteria_json: criteria } = batch;
      
      if (!criteria) continue;

      // Build ILIKE query
      let query = "SELECT id, name, email FROM users WHERE role = 'user'";
      const params = [];

      if (criteria.department && criteria.department.trim()) {
        params.push(`%${criteria.department.trim()}%`);
        query += ` AND department ILIKE $${params.length}`;
      }
      if (criteria.designation && criteria.designation.trim()) {
        const designations = criteria.designation.split(',').map(d => d.trim()).filter(Boolean);
        if (designations.length === 1) {
          params.push(`%${designations[0]}%`);
          query += ` AND designation ILIKE $${params.length}`;
        } else if (designations.length > 1) {
          const conditions = designations.map(d => {
            params.push(`%${d}%`);
            return `designation ILIKE $${params.length}`;
          });
          query += ` AND (${conditions.join(' OR ')})`;
        }
      }
      if (criteria.location && criteria.location.trim()) {
        params.push(`%${criteria.location.trim()}%`);
        query += ` AND location ILIKE $${params.length}`;
      }

      const matchingUsers = await pool.query(query, params);
      
      for (const user of matchingUsers.rows) {
        console.log(`✨ Re-Enrolling ${user.name} into batch "${batchName}" and sending email...`);
        
        // Delete existing progress/enrollment to re-trigger cleanly
        await pool.query(`DELETE FROM progress WHERE user_id = $1 AND batch_id = $2`, [user.id, batchId]);
        await pool.query(`DELETE FROM enrollments WHERE user_id = $1 AND batch_id = $2`, [user.id, batchId]);

        // Re-enroll
        await pool.query(
          `INSERT INTO enrollments (user_id, batch_id, status) VALUES ($1, $2, 'active')`,
          [user.id, batchId]
        );

        // Give them progress items
        const batchCourses = await pool.query(
          `SELECT course_id, order_number FROM batch_courses WHERE batch_id = $1 ORDER BY order_number ASC`,
          [batchId]
        );
        
        for (let i = 0; i < batchCourses.rows.length; i++) {
          const status = i === 0 ? 'in_progress' : 'pending';
          await pool.query(
            `INSERT INTO progress (user_id, course_id, batch_id, status, started_at)
             VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
            [user.id, batchCourses.rows[i].course_id, batchId, status, i === 0 ? new Date() : null]
          );
        }

        // ✉️ Send the actual email
        const emailContent = templates.enrollment(user.name, batchName, process.env.FRONTEND_URL);
        await sendMail({ to: user.email, ...emailContent });
      }
    }

    console.log(`\n✅ Finished re-enrolling matching users and sent actual emails!`);
    await pool.end();
  } catch (err) {
    console.error('Error:', err.message);
    await pool.end();
  }
}

fixEnrollments();
