require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function fixUserRoles() {
  const client = await pool.connect();
  try {
    console.log('🚀 Fixing user roles check constraint...');

    // 1. Drop existing constraint
    await client.query(`
      ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
    `);

    // 2. Add new constraint with all valid roles
    await client.query(`
      ALTER TABLE users 
      ADD CONSTRAINT users_role_check 
      CHECK (role IN ('hr', 'sme', 'trainer', 'user'));
    `);

    console.log('✅ Users role constraint updated successfully!');
    console.log('Valid roles: hr, sme, trainer, user');

  } catch (err) {
    console.error('❌ Error fixing roles:', err.message);
  } finally {
    client.release();
    pool.end();
  }
}

fixUserRoles();
