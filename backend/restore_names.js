const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://postgres:deeptech@localhost:5432/Rag_system_db' });

const employees = [
  { name: 'Sneha',   email: 'dtlpsneha@gmail.com' },
  { name: 'Saranya', email: 'dtlpsaranya@gmail.com' },
  { name: 'Karthik', email: 'karthik.kumar@dtlp.com' },
  { name: 'Priya',   email: 'priya.v@dtlp.com' },
  { name: 'Arun',    email: 'arun.R@dtlp.com' },
  { name: 'Divya',   email: 'divya.m@dtlp.com' },
  { name: 'Manoj',   email: 'manoj.s@dtlp.com' },
  { name: 'Lakshmi', email: 'lakshmi.n@dtlp.com' },
  { name: 'Rajesh',  email: 'rajesh.p@dtlp.com' },
  { name: 'Anitha',  email: 'anitha.k@dtlp.com' },
  { name: 'Sanjana', email: 'sanjanaviswanathanb@gmail.com' },
  { name: 'Balaji',  email: 'balajidhanasekar2004@gmail.com' },
  { name: 'Sanjana', email: 'sanjanasanju1823@gmail.com' },
  { name: 'Sanjana', email: 'dtlpsanjana@gmail.com' },
  { name: 'User2',   email: 'user2@lms.com' }, // Default cases just to keep clean
  { name: 'User3',   email: 'user3@lms.com' }
];

async function updateNames() {
  for (const emp of employees) {
    const res = await pool.query('UPDATE users SET name = $1 WHERE email = $2 RETURNING id', [emp.name, emp.email]);
    if (res.rows.length > 0) {
      console.log(`Updated email ${emp.email} to name ${emp.name}`);
    }
  }
  await pool.end();
}

updateNames().catch(e => { console.error(e); process.exit(1); });
