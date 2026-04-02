require('dotenv').config();
const pool = require('../src/config/db');

async function debug() {
  try {
    const result = await pool.query(`
      SELECT p.*, c.title as course_title, c.file_url, c.file_type, bc.order_number,
             c.id as course_id,
             (SELECT COUNT(*) FROM chapters WHERE course_id = c.id) as total_chapters,
             (SELECT COUNT(*) FROM lessons WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id = c.id)) as total_lessons
      FROM progress p
      JOIN courses c ON p.course_id = c.id
      JOIN batch_courses bc ON c.id = bc.course_id AND p.batch_id = bc.batch_id
      LIMIT 1
    `);
    console.log(JSON.stringify(result.rows[0], null, 2));
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

debug();
