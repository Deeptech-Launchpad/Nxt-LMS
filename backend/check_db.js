const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://postgres:deeptech@localhost:5432/Rag_system_db' });

async function check() {
  console.log('=== Certificates ===');
  const certs = await pool.query('SELECT * FROM certificates ORDER BY id DESC');
  console.log(certs.rows.length === 0 ? 'NO CERTIFICATES IN DB!' : JSON.stringify(certs.rows, null, 2));

  console.log('\n=== Enrollments + Status ===');
  const enrs = await pool.query(`SELECT e.id, u.name, u.email, b.name as batch, e.status, e.completed_at FROM enrollments e JOIN users u ON e.user_id = u.id JOIN batches b ON e.batch_id = b.id ORDER BY e.id`);
  enrs.rows.forEach(r => console.log(`  [${r.status}] ${r.name} (${r.email}) in batch "${r.batch}", completed_at=${r.completed_at}`));

  console.log('\n=== Submissions (recent 10) ===');
  const subs = await pool.query(`SELECT s.id, u.name, a.title as assessment, s.score, s.status, s.submitted_at FROM submissions s JOIN users u ON s.user_id = u.id JOIN assessments a ON s.assessment_id = a.id ORDER BY s.submitted_at DESC LIMIT 10`);
  subs.rows.forEach(r => console.log(`  Sub#${r.id} [${r.status}] ${r.name} - ${r.assessment}: ${r.score}%`));

  console.log('\n=== Progress per user ===');
  const prog = await pool.query(`SELECT u.name, c.title, p.status FROM progress p JOIN users u ON p.user_id = u.id JOIN courses c ON p.course_id = c.id ORDER BY u.name, c.id`);
  prog.rows.forEach(r => console.log(`  ${r.name}: ${r.title} => ${r.status}`));

  await pool.end();
}

check().catch(e => { console.error(e); process.exit(1); });
