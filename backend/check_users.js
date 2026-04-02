const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://postgres:deeptech@localhost:5432/Rag_system_db' });

async function check() {
  const users = await pool.query('SELECT id, name, email FROM users');
  console.log(JSON.stringify(users.rows, null, 2));
  await pool.end();
}

check().catch(e => { console.error(e); process.exit(1); });
