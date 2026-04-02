require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const employees = [
  // User-provided employees
  { name: 'Sneha',   email: 'dtlpsneha@gmail.com',   department: 'Software Developer', designation: 'ERP Developer',      location: 'Coimbatore' },
  { name: 'Saranya', email: 'dtlpsaranya@gmail.com', department: 'Software Developer', designation: 'Software Engineer',  location: 'Coimbatore' },

  // Additional sample employees
  { name: 'Karthik',  email: 'karthik.kumar@dtlp.com',  department: 'Software Developer', designation: 'Software Engineer',  location: 'Coimbatore' },
  { name: 'Priya',    email: 'priya.v@dtlp.com',         department: 'Software Developer', designation: 'ERP Developer',      location: 'Chennai' },
  { name: 'Arun',     email: 'arun.R@dtlp.com',          department: 'Software Developer', designation: 'Software Engineer',  location: 'Coimbatore' },
  { name: 'Divya',    email: 'divya.m@dtlp.com',         department: 'Software Developer', designation: 'ERP Developer',      location: 'Coimbatore' },
  { name: 'Manoj',    email: 'manoj.s@dtlp.com',         department: 'Sales',             designation: 'Sales Executive',   location: 'Mumbai' },
  { name: 'Lakshmi',  email: 'lakshmi.n@dtlp.com',       department: 'Sales',             designation: 'Sales Executive',   location: 'Chennai' },
  { name: 'Rajesh',   email: 'rajesh.p@dtlp.com',        department: 'HR',                designation: 'HR Executive',      location: 'Coimbatore' },
  { name: 'Anitha',   email: 'anitha.k@dtlp.com',        department: 'Software Developer', designation: 'Software Engineer', location: 'Bangalore' },
];

async function seed() {
  const passwordHash = await bcrypt.hash('Dtlp@2024', 10); // Default password (OTP is used for login anyway)
  let inserted = 0;
  let skipped = 0;

  for (const emp of employees) {
    try {
      const existing = await pool.query('SELECT id FROM users WHERE email = $1', [emp.email]);
      if (existing.rows.length > 0) {
        console.log(`⚠️  Skipped (already exists): ${emp.email}`);
        skipped++;
        continue;
      }

      await pool.query(
        `INSERT INTO users (name, email, password_hash, role, department, designation, location, is_active)
         VALUES ($1, $2, $3, 'user', $4, $5, $6, true)`,
        [emp.name, emp.email, passwordHash, emp.department, emp.designation, emp.location]
      );

      console.log(`✅ Inserted: ${emp.name} (${emp.email}) — ${emp.designation} @ ${emp.department}`);
      inserted++;
    } catch (err) {
      console.error(`❌ Error inserting ${emp.email}:`, err.message);
    }
  }

  console.log(`\n📊 Done! ${inserted} inserted, ${skipped} skipped.`);
  await pool.end();
}

seed();
