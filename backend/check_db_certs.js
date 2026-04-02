const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://postgres:deeptech@localhost:5432/Rag_system_db' });

async function check() {
  console.log('=== Certificates ===');
  const certs = await pool.query(`
    SELECT c.id, c.user_id, u.name as user_name, b.name as batch_name, c.certificate_uuid 
    FROM certificates c
    JOIN users u ON c.user_id = u.id
    JOIN batches b ON c.batch_id = b.id
  `);
  console.log(certs.rows.length === 0 ? 'NO CERTIFICATES IN DB!' : JSON.stringify(certs.rows, null, 2));

  console.log('\n=== Users with all courses completed ===');
  // Find users who have completed all courses in their batch
  const test = await pool.query(`
    SELECT u.id as user_id, u.name, b.id as batch_id, b.name as batch_name, 
           COUNT(bc.course_id) as total_courses,
           COUNT(CASE WHEN p.status = 'completed' THEN 1 END) as completed_courses
    FROM enrollments e
    JOIN users u ON e.user_id = u.id
    JOIN batches b ON e.batch_id = b.id
    JOIN batch_courses bc ON b.id = bc.batch_id
    LEFT JOIN progress p ON u.id = p.user_id AND bc.course_id = p.course_id AND p.batch_id = b.id
    GROUP BY u.id, u.name, b.id, b.name
    HAVING COUNT(bc.course_id) = COUNT(CASE WHEN p.status = 'completed' THEN 1 END)
  `);
  console.log(JSON.stringify(test.rows, null, 2));

  await pool.end();
}

check().catch(e => { console.error(e); process.exit(1); });
