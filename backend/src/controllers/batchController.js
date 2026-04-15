const pool = require('../config/db');
const { sendMail, templates } = require('../services/emailService');

exports.createBatch = async (req, res) => {
  const { name, description, start_date, end_date, criteria } = req.body;

  if (!name || !start_date) {
    return res.status(400).json({ message: 'Batch name and start date are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const batchResult = await client.query(
      `INSERT INTO batches (name, description, start_date, end_date, created_by, status)
       VALUES ($1, $2, $3, $4, $5, 'active') RETURNING *`,
      [name, description, start_date, end_date || null, req.user.id]
    );
    const batchId = batchResult.rows[0].id;

    if (criteria) {
      await client.query(
        `INSERT INTO eligibility (batch_id, criteria_json) VALUES ($1, $2)`,
        [batchId, JSON.stringify(criteria)]
      );
    }

    await client.query('COMMIT');
    res.status(201).json(batchResult.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error creating batch' });
  } finally {
    client.release();
  }
};

exports.updateBatch = async (req, res) => {
  const { batchId } = req.params;
  const { name, description, start_date, end_date, criteria } = req.body;

  if (!name || !start_date) {
    return res.status(400).json({ message: 'Batch name and start date are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const batchResult = await client.query(
      `UPDATE batches 
       SET name = $1, description = $2, start_date = $3, end_date = $4
       WHERE id = $5 RETURNING *`,
      [name, description, start_date, end_date || null, batchId]
    );

    if (batchResult.rows.length === 0) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    // Clear old eligibility and insert new
    await client.query(`DELETE FROM eligibility WHERE batch_id = $1`, [batchId]);
    if (criteria) {
      await client.query(
        `INSERT INTO eligibility (batch_id, criteria_json) VALUES ($1, $2)`,
        [batchId, JSON.stringify(criteria)]
      );
    }

    await client.query('COMMIT');
    res.json(batchResult.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error updating batch' });
  } finally {
    client.release();
  }
};

exports.mapCoursesToBatch = async (req, res) => {
  const { batchId } = req.params;
  const { courseMappings } = req.body; // Array of { courseId, orderNumber }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Clear existing mappings
    await client.query('DELETE FROM batch_courses WHERE batch_id = $1', [batchId]);

    // Insert new mappings
    for (const mapping of courseMappings) {
      await client.query(
        `INSERT INTO batch_courses (batch_id, course_id, order_number) VALUES ($1, $2, $3)`,
        [batchId, mapping.courseId, mapping.orderNumber]
      );
    }

    await client.query('COMMIT');
    res.json({ message: 'Courses mapped successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error mapping courses' });
  } finally {
    client.release();
  }
};

exports.triggerAutoEnrollment = async (req, res) => {
  const { batchId } = req.params;
  const { manualUserIds = [] } = req.body;

  try {
    // Get batch and criteria
    const batchResult = await pool.query(
      `SELECT b.name, e.criteria_json FROM batches b
       LEFT JOIN eligibility e ON b.id = e.batch_id
       WHERE b.id = $1`,
      [batchId]
    );

    if (batchResult.rows.length === 0) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    const { name: batchName, criteria_json: criteria } = batchResult.rows[0];
    
    // Build dynamic query with ILIKE for case-insensitive matching
    let query = "SELECT id, name, email FROM users WHERE role = 'user'";
    const params = [];

    if (criteria) {
      if (criteria.department && criteria.department.trim()) {
        params.push(`%${criteria.department.trim()}%`);
        query += ` AND department ILIKE $${params.length}`;
      }
      if (criteria.designation && criteria.designation.trim()) {
        // Support multiple designations separated by comma (e.g. "ERP Developer,Software Engineer")
        const designations = criteria.designation.split(',').map(d => d.trim()).filter(Boolean);
        if (designations.length === 1) {
          params.push(`%${designations[0]}%`);
          query += ` AND designation ILIKE $${params.length}`;
        } else if (designations.length > 1) {
          const designationConditions = designations.map((d, i) => {
            params.push(`%${d}%`);
            return `designation ILIKE $${params.length}`;
          });
          query += ` AND (${designationConditions.join(' OR ')})`;
        }
      }
      if (criteria.location && criteria.location.trim()) {
        params.push(`%${criteria.location.trim()}%`);
        query += ` AND location ILIKE $${params.length}`;
      }
    }

    console.log('🔍 Auto Enrollment query:', query, 'Params:', params);
    let allUsersToEnroll = [];

    // Enrollment is strictly limited to manually selected users in Step 4
    if (manualUserIds && manualUserIds.length > 0) {
      const manualUsers = await pool.query(
        'SELECT id, name, email FROM users WHERE id = ANY($1) AND role = $2',
        [manualUserIds, 'user']
      );
      allUsersToEnroll = manualUsers.rows;
    }

    console.log(`📧 Found ${allUsersToEnroll.length} unique users to enroll for batch "${batchName}"`);

    for (const user of allUsersToEnroll) {
      // Enroll user
      await pool.query(
        `INSERT INTO enrollments (user_id, batch_id, status)
         VALUES ($1, $2, 'active') ON CONFLICT (user_id, batch_id) DO NOTHING`,
        [user.id, batchId]
      );

      // Create notification
      await pool.query(
        `INSERT INTO notifications (user_id, message, type, link)
         VALUES ($1, $2, 'enrollment', '/user/dashboard')`,
        [user.id, `You have been enrolled in ${batchName}. Login to start learning.`]
      );

      // Create initial progress for each course in the batch (first course unlocked)
      const batchCourses = await pool.query(
        `SELECT course_id, order_number FROM batch_courses WHERE batch_id = $1 ORDER BY order_number ASC`,
        [batchId]
      );
      
      for (let i = 0; i < batchCourses.rows.length; i++) {
        const status = 'pending';
        await pool.query(
          `INSERT INTO progress (user_id, course_id, batch_id, status, started_at)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, course_id, batch_id) DO NOTHING`,
          [user.id, batchCourses.rows[i].course_id, batchId, status, null]
        );
      }

      // Send Email
      const emailContent = templates.enrollment(user.name, batchName, process.env.FRONTEND_URL);
      await sendMail({ to: user.email, ...emailContent });
      console.log(`✅ Enrolled and emailed: ${user.name} (${user.email})`);
    }

    res.json({ 
      message: `Enrollment complete. ${allUsersToEnroll.length} users enrolled.`,
      enrolledUsers: allUsersToEnroll.map(u => ({ name: u.name, email: u.email }))
    });
  } catch (err) {
    console.error('❌ Enrollment error:', err);
    res.status(500).json({ message: 'Server error during auto-enrollment' });
  }
};


exports.getBatches = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT b.*, u.name as creator_name,
      (SELECT COUNT(*) FROM enrollments e WHERE e.batch_id = b.id) as user_count,
      (SELECT COUNT(*) FROM batch_courses bc WHERE bc.batch_id = b.id) as course_count,
      (
        SELECT COUNT(e.user_id) 
        FROM enrollments e 
        JOIN batch_courses bc ON e.batch_id = bc.batch_id 
        WHERE e.batch_id = b.id
      ) as total_courses,
      (
        SELECT COUNT(DISTINCT e.user_id || '-' || bc.course_id)
        FROM enrollments e 
        JOIN batch_courses bc ON e.batch_id = bc.batch_id
        LEFT JOIN progress p ON p.user_id = e.user_id AND p.course_id = bc.course_id AND p.batch_id = e.batch_id
        LEFT JOIN assessments a ON a.course_id = bc.course_id
        LEFT JOIN submissions s ON s.user_id = e.user_id AND s.assessment_id = a.id
        WHERE e.batch_id = b.id AND (p.status = 'completed' OR s.id IS NOT NULL)
      ) as completed_courses,
      (
        SELECT COUNT(s.id)
        FROM enrollments e
        JOIN batch_courses bc ON e.batch_id = bc.batch_id
        JOIN assessments a ON a.course_id = bc.course_id
        JOIN submissions s ON s.assessment_id = a.id AND s.user_id = e.user_id
        WHERE e.batch_id = b.id AND s.status = 'pending'
      ) as pending_validation
      FROM batches b
      LEFT JOIN users u ON b.created_by = u.id
      ORDER BY b.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching batches' });
  }
};

exports.getBatchDetail = async (req, res) => {
  const { batchId } = req.params;
  try {
    const batchResult = await pool.query(
      `SELECT b.*, e.criteria_json, u.name as creator_name FROM batches b 
       LEFT JOIN eligibility e ON b.id = e.batch_id
       LEFT JOIN users u ON b.created_by = u.id WHERE b.id = $1`,
      [batchId]
    );
    if (!batchResult.rows.length) return res.status(404).json({ message: 'Batch not found' });

    const users = await pool.query(`
      SELECT 
        u.id, u.name, u.email, u.department,
        GREATEST(
          COALESCE(
            ROUND(
              (SELECT COUNT(lp.id) 
               FROM lesson_progress lp 
               JOIN lessons l ON lp.lesson_id = l.id 
               JOIN chapters ch ON l.chapter_id = ch.id 
               JOIN batch_courses bc2 ON ch.course_id = bc2.course_id 
               WHERE bc2.batch_id = $1 AND lp.user_id = u.id AND lp.is_completed = true)::numeric /
              NULLIF(
                (SELECT COUNT(l.id) 
                 FROM lessons l 
                 JOIN chapters ch ON l.chapter_id = ch.id 
                 JOIN batch_courses bc2 ON ch.course_id = bc2.course_id 
                 WHERE bc2.batch_id = $1), 0
              ) * 100
            ), 0
          ),
          CASE WHEN MAX(s.score) IS NOT NULL THEN 100 ELSE 0 END
        ) as progress_pct,
        MAX(s.score) as last_score
      FROM enrollments e
      JOIN users u ON e.user_id = u.id
      JOIN batch_courses bc ON e.batch_id = bc.batch_id
      LEFT JOIN progress p 
        ON u.id = p.user_id 
        AND p.batch_id = e.batch_id 
        AND p.course_id = bc.course_id
      LEFT JOIN assessments a ON a.course_id = bc.course_id
      LEFT JOIN submissions s 
        ON u.id = s.user_id 
        AND s.assessment_id = a.id
      WHERE e.batch_id = $1
      GROUP BY u.id
      ORDER BY u.name ASC
    `, [batchId]);

    const courses = await pool.query(`
      SELECT c.id, c.title, c.file_type, bc.order_number
      FROM batch_courses bc
      JOIN courses c ON bc.course_id = c.id
      WHERE bc.batch_id = $1
      ORDER BY bc.order_number ASC
    `, [batchId]);

    res.json({
      ...batchResult.rows[0],
      users: users.rows,
      courses: courses.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching batch detail' });
  }
};

exports.deleteBatch = async (req, res) => {
  const { batchId } = req.params;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Delete related records that don't have ON DELETE CASCADE
    await client.query('DELETE FROM progress WHERE batch_id = $1', [batchId]);
    await client.query('DELETE FROM certificates WHERE batch_id = $1', [batchId]);
    await client.query('DELETE FROM enrollments WHERE batch_id = $1', [batchId]);
    await client.query('DELETE FROM extra_courses WHERE batch_id = $1', [batchId]);

    // 2. Delete the batch itself (eligibility and batch_courses will cascade)
    const result = await client.query('DELETE FROM batches WHERE id = $1 RETURNING *', [batchId]);

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Batch not found' });
    }

    await client.query('COMMIT');
    res.json({ message: 'Batch deleted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Delete batch error:', err);
    res.status(500).json({ message: 'Server error deleting batch' });
  } finally {
    client.release();
  }
};
