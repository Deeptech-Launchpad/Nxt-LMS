require('dotenv').config();
const pool = require('../src/config/db');

async function debug() {
  const userId = 5; // Learner Alex
  try {
    const result = await pool.query(`
      SELECT p.*, c.title as course_title, c.file_url, c.file_type, bc.order_number,
             c.id as course_id,
             (SELECT COUNT(*) FROM chapters WHERE course_id = c.id) as total_chapters,
             (SELECT COUNT(*) FROM lessons WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id = c.id)) as total_lessons,
             (SELECT COUNT(*) FROM lesson_progress lp 
              JOIN lessons l ON lp.lesson_id = l.id 
              JOIN chapters ch ON l.chapter_id = ch.id
              WHERE lp.user_id = p.user_id AND ch.course_id = c.id AND lp.is_completed = true) as completed_lessons
      FROM progress p
      JOIN courses c ON p.course_id = c.id
      JOIN batch_courses bc ON c.id = bc.course_id AND p.batch_id = bc.batch_id
      WHERE p.user_id = $1
      ORDER BY bc.order_number ASC
    `, [userId]);
    console.log("=== Progress Data for User 5 ===");
    console.log(JSON.stringify(result.rows, null, 2));
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

debug();
