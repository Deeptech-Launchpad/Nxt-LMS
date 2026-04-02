require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function debug() {
  const query = "SELECT id, name, email, department, designation FROM users WHERE role = 'user' AND department ILIKE $1 AND (designation ILIKE $2 OR designation ILIKE $3)";
  const params = ['%software developer%', '%ERP developer%', '%Software Engineer%'];
  
  console.log("Query:", query);
  console.log("Params:", params);
  
  const res = await pool.query(query, params);
  console.log(res.rows);
  
  console.log("All users:");
  const all = await pool.query("SELECT id, name, email, department, designation FROM users");
  all.rows.forEach(r => console.log(r));
  
  await pool.end();
}

debug();
