const pool = require('../config/db');
const bcrypt = require('bcryptjs');

exports.getUsers = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, name, email, role, department, designation, location, is_active, created_at
      FROM users
      ORDER BY LOWER(name) ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching users' });
  }
};

exports.getHRDashboardStats = async (req, res) => {
  try {
    const totalUsers = await pool.query("SELECT COUNT(*) FROM users WHERE role = 'user'");
    const totalCourses = await pool.query('SELECT COUNT(*) FROM courses');
    const totalEnrollments = await pool.query('SELECT COUNT(*) FROM enrollments');
    const completedEnrollments = await pool.query("SELECT COUNT(*) FROM enrollments WHERE status = 'completed'");
    const pendingValidations = await pool.query("SELECT COUNT(*) FROM submissions WHERE status = 'pending'");

    const passRate = totalEnrollments.rows[0].count > 0
      ? (completedEnrollments.rows[0].count / totalEnrollments.rows[0].count) * 100
      : 0;

    res.json({
      totalUsers:          totalUsers.rows[0].count,
      totalCourses:        totalCourses.rows[0].count,
      passRate:            passRate.toFixed(2),
      pendingValidations:  pendingValidations.rows[0].count
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching dashboard stats' });
  }
};

exports.getRecentActivity = async (req, res) => {
  try {
    const activity = await pool.query(`
      SELECT 
        u.name,
        b.name as batch_name,
        s.score as last_score,
        s.submitted_at
      FROM submissions s
      JOIN users u ON s.user_id = u.id
      JOIN assessments a ON s.assessment_id = a.id
      JOIN batch_courses bc ON a.course_id = bc.course_id
      JOIN batches b ON bc.batch_id = b.id
      JOIN enrollments e ON e.user_id = u.id AND e.batch_id = b.id
      ORDER BY s.submitted_at DESC
      LIMIT 6
    `);
    res.json(activity.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching recent activity' });
  }
};

exports.getUserProgress = async (req, res) => {
  const userId = req.params.userId || req.user.id;
  try {
    const enrollments = await pool.query(`
      SELECT b.id as batch_id, b.name as batch_name, e.status as enrollment_status, e.enrolled_at
      FROM enrollments e
      JOIN batches b ON e.batch_id = b.id
      WHERE e.user_id = $1
    `, [userId]);

    const progress = await pool.query(`
      SELECT p.*, c.title as course_title, c.file_url, c.file_type, bc.order_number,
             c.id as course_id,
             s.status as submission_status, s.mcq_score, s.score as final_score,
             s.obtained_marks, s.total_marks, s.attempt_number,
             (SELECT COUNT(*) FROM chapters WHERE course_id = c.id) as total_chapters,
             (SELECT COUNT(*) FROM lessons WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id = c.id)) as total_lessons,
             (SELECT COUNT(*) FROM lesson_progress lp 
              JOIN lessons l ON lp.lesson_id = l.id 
              JOIN chapters ch ON l.chapter_id = ch.id
              WHERE lp.user_id = p.user_id AND ch.course_id = c.id AND lp.is_completed = true) as completed_lessons
      FROM progress p
      JOIN courses c ON p.course_id = c.id
      JOIN batch_courses bc ON c.id = bc.course_id AND p.batch_id = bc.batch_id
      LEFT JOIN LATERAL (
        SELECT status, mcq_score, score, obtained_marks, total_marks, attempt_number
        FROM submissions
        WHERE user_id = p.user_id AND assessment_id = (SELECT id FROM assessments WHERE course_id = p.course_id LIMIT 1)
        ORDER BY submitted_at DESC
        LIMIT 1
      ) s ON true
      WHERE p.user_id = $1
      ORDER BY bc.order_number ASC
    `, [userId]);

    const certificates = await pool.query(`
      SELECT cert.*, b.name as batch_name
      FROM certificates cert
      LEFT JOIN batches b ON cert.batch_id = b.id
      WHERE cert.user_id = $1
    `, [userId]);

    res.json({ enrollments: enrollments.rows, progress: progress.rows, certificates: certificates.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching user progress' });
  }
};

exports.getReports = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.name, u.email, u.department, u.id AS user_id,
        b.name AS batch_name, b.id AS batch_id, b.status AS batch_status,
        COUNT(DISTINCT bc.course_id)                                          AS total_courses,
        COUNT(DISTINCT CASE WHEN p.status = 'completed' THEN p.course_id END) AS completed_courses,
        MAX(s.score)                                                           AS last_score
      FROM users u
      JOIN enrollments   e  ON u.id  = e.user_id
      JOIN batches       b  ON e.batch_id = b.id
      JOIN batch_courses bc ON b.id  = bc.batch_id
      LEFT JOIN progress p
        ON  u.id         = p.user_id
        AND b.id         = p.batch_id
        AND bc.course_id = p.course_id
      LEFT JOIN assessments a ON a.course_id = bc.course_id
      LEFT JOIN submissions  s
        ON  s.user_id       = u.id
        AND s.assessment_id = a.id
      WHERE u.role = 'user'
        AND b.status = 'active'
      GROUP BY u.id, b.id
      ORDER BY b.name ASC, u.name ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching reports' });
  }
};

exports.getCourseReports = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        c.id, 
        c.title,
        COUNT(DISTINCT e.user_id) as total_enrolled,
        COUNT(DISTINCT p.user_id) FILTER (WHERE p.status = 'completed') as completed_count,
        AVG(s.score) as avg_score
      FROM courses c
      LEFT JOIN batch_courses bc ON c.id = bc.course_id
      LEFT JOIN enrollments e ON bc.batch_id = e.batch_id
      LEFT JOIN progress p ON c.id = p.course_id AND e.user_id = p.user_id
      LEFT JOIN assessments a ON c.id = a.course_id
      LEFT JOIN (
        SELECT assessment_id, user_id, MAX(score) as score
        FROM submissions
        GROUP BY assessment_id, user_id
      ) s ON s.assessment_id = a.id AND s.user_id = e.user_id
      GROUP BY c.id, c.title
      ORDER BY c.title ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching course reports' });
  }
};

// ── User Profile ──────────────────────────────────────────────────────────────
exports.getProfile = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.id, u.name, u.email, u.role, u.department, u.designation, u.location,
        (SELECT COUNT(DISTINCT course_id) FROM progress WHERE user_id = u.id AND status = 'completed') as completed_courses,
        (SELECT COUNT(*) FROM certificates WHERE user_id = u.id) as certificates_count,
        (SELECT COUNT(*) FROM submissions WHERE user_id = u.id AND status = 'approved') as passed_assessments
      FROM users u WHERE u.id = $1
    `, [req.user.id]);
    if (!result.rows.length) return res.status(404).json({ message: 'User not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching profile' });
  }
};

exports.updateProfile = async (req, res) => {
  const { name, department, designation } = req.body;
  try {
    const result = await pool.query(
      `UPDATE users SET name=$1, department=$2, designation=$3 WHERE id=$4
       RETURNING id, name, email, role, department, designation`,
      [name, department, designation, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update profile' });
  }
};

exports.changePassword = async (req, res) => {
  const { old_password, new_password } = req.body;
  try {
    const u = await pool.query('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
    if (!u.rows.length) return res.status(404).json({ message: 'User not found' });
    const valid = await bcrypt.compare(old_password, u.rows[0].password_hash);
    if (!valid) return res.status(400).json({ message: 'Current password is incorrect' });
    const hash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [hash, req.user.id]);
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to change password' });
  }
};

// ── Create User (HR) ──────────────────────────────────────────────────────────
exports.createUser = async (req, res) => {
  const { name, email, password, role, department, designation, location } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Deactivate any account(s) currently active on this email — a handover,
    // not a duplicate. The old account and its history/certificates are kept,
    // just retired so login/OTP/Google no longer resolve to it.
    const deactivated = await client.query(
      `UPDATE users SET is_active = false WHERE email = $1 AND is_active = true
       RETURNING id, name`,
      [email]
    );

    const hash = await bcrypt.hash(password, 10);
    const result = await client.query(
      `INSERT INTO users (name, email, password_hash, role, department, designation, location, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,true) RETURNING id, name, email, role, department, designation`,
      [name, email, hash, role || 'user', department, designation, location]
    );

    await client.query('COMMIT');
    res.status(201).json({
      ...result.rows[0],
      deactivated_accounts: deactivated.rows
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Failed to create user' });
  } finally {
    client.release();
  }
};

// ── Update User (HR) ──────────────────────────────────────────────────────────
exports.updateUser = async (req, res) => {
  const { userId } = req.params;
  const { name, email, role, department, designation, location, is_active } = req.body;
  
  try {
    // Check if email is being changed and if it conflicts with another user
    if (email) {
      const existing = await pool.query('SELECT id FROM users WHERE email=$1 AND id != $2', [email, userId]);
      if (existing.rows.length) return res.status(400).json({ message: 'Email already exists for another user' });
    }

    const result = await pool.query(
      `UPDATE users 
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           role = COALESCE($3, role),
           department = COALESCE($4, department),
           designation = COALESCE($5, designation),
           location = COALESCE($6, location),
           is_active = COALESCE($7, is_active)
       WHERE id = $8
       RETURNING id, name, email, role, department, designation, location, is_active`,
      [name, email, role, department, designation, location, is_active, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update user' });
  }
};

// ── Delete User (HR) ──────────────────────────────────────────────────────────
exports.deleteUser = async (req, res) => {
  const { userId } = req.params;

  // Prevent HR from deleting themselves
  if (parseInt(userId) === req.user.id) {
    return res.status(400).json({ message: 'You cannot delete your own account' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Check user exists
    const userCheck = await client.query('SELECT id, name, role FROM users WHERE id = $1', [userId]);
    if (!userCheck.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'User not found' });
    }

    // Step 1: NULL out FK references in other tables (creator/claimer references)
    await client.query('UPDATE courses     SET uploaded_by           = NULL WHERE uploaded_by           = $1', [userId]);
    await client.query('UPDATE batches     SET created_by            = NULL WHERE created_by            = $1', [userId]);
    await client.query('UPDATE assessments SET created_by            = NULL WHERE created_by            = $1', [userId]);
    await client.query('UPDATE submissions SET claimed_by_sme_id     = NULL WHERE claimed_by_sme_id     = $1', [userId]);
    await client.query('UPDATE submissions SET claimed_by_trainer_id = NULL WHERE claimed_by_trainer_id = $1', [userId]);
    await client.query('UPDATE validation  SET trainer_id            = NULL WHERE trainer_id            = $1', [userId]);
    await client.query('UPDATE extra_courses SET assigned_by         = NULL WHERE assigned_by           = $1', [userId]);

    // Step 2: Delete the user's own data records
    await client.query('DELETE FROM lesson_progress          WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM knowledge_check_attempts WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM notifications            WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM certificates             WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM extra_courses            WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM progress                 WHERE user_id = $1', [userId]);
    // Delete validation records linked to this user's submissions BEFORE deleting submissions
    await client.query('DELETE FROM validation WHERE submission_id IN (SELECT id FROM submissions WHERE user_id = $1)', [userId]);
    await client.query('DELETE FROM submissions              WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM enrollments              WHERE user_id = $1', [userId]);

    // Step 3: Delete the user
    await client.query('DELETE FROM users WHERE id = $1', [userId]);

    await client.query('COMMIT');
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Delete user error:', err);
    res.status(500).json({ message: 'Server error deleting user', detail: err.message });
  } finally {
    client.release();
  }
};
