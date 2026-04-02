require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function listAllUsers() {
  try {
    const res = await pool.query('SELECT id, name, email, role FROM users ORDER BY id');
    console.log('--- USER LIST ---');
    res.rows.forEach(user => {
      console.log(`ID: ${user.id} | Name: ${user.name} | Email: ${user.email} | Role: ${user.role}`);
    });
    console.log('-----------------');
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

listAllUsers();
