const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

exports.uploadCourse = async (req, res) => {
  const { title, description, category } = req.body;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }

  try {
    const fileUrl = `/uploads/${file.filename}`;
    const result = await pool.query(
      `INSERT INTO courses (title, description, category, file_url, file_type, original_name, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [title, description, category, fileUrl, file.mimetype, file.originalname, req.user.id]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('uploadCourse error:', err.code, err.message, err.detail);
    res.status(500).json({ message: 'Server error during course upload', detail: err.message });
  }
};

exports.getCourses = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.*, 
        (SELECT count(id) FROM chapters WHERE course_id = c.id) as chapter_count,
        (SELECT count(id) FROM lessons WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id = c.id)) as lesson_count
      FROM courses c 
      ORDER BY c.created_at DESC
    `);
    res.json(result.rows[0] ? result.rows : []);
  } catch (err) {
    console.error('getCourses error:', err.code, err.message, err.detail);
    res.status(500).json({ message: 'Server error fetching courses', detail: err.message });
  }
};

exports.getCourseById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(`
      SELECT c.*, 
        (SELECT count(id) FROM chapters WHERE course_id = c.id) as chapter_count,
        (SELECT count(id) FROM lessons WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id = c.id)) as lesson_count
      FROM courses c 
      WHERE c.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Course not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching course details' });
  }
};

exports.deleteCourse = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM courses WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Course not found' });
    }
    res.json({ message: 'Course deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error deleting course' });
  }
};

exports.assignExtraCourse = async (req, res) => {
  const { userId, courseId, batchId, reason } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO extra_courses (user_id, course_id, batch_id, assigned_by, reason)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, courseId, batchId, req.user.id, reason]
    );

    // Create notification for user
    await pool.query(
      `INSERT INTO notifications (user_id, message, type, link)
       VALUES ($1, $2, 'extra_course', '/user/dashboard')`,
      [userId, `A new support course has been assigned to you: ${reason}`]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error assigning extra course' });
  }
};

exports.getSupportQueue = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT e.*, u.name as user_name, u.email, u.department,
             c.title as extra_course_title, 
             b.name as batch_name,
             (SELECT p.status FROM progress p WHERE p.user_id = e.user_id AND p.course_id = e.course_id AND p.batch_id = e.batch_id) as course_status
      FROM extra_courses e
      JOIN users u ON e.user_id = u.id
      JOIN courses c ON e.course_id = c.id
      JOIN batches b ON e.batch_id = b.id
      ORDER BY e.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching support queue' });
  }
};

exports.resolveSupportCourse = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `UPDATE extra_courses SET status = 'resolved' WHERE id = $1 RETURNING *`,
      [id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Support ticket not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error resolving support ticket' });
  }
};

