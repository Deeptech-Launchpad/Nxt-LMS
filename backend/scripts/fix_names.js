require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function fixUserNames() {
  try {
    console.log('🔄 Updating user names to match their emails...');
    
    // Get all users
    const res = await pool.query('SELECT id, email, name FROM users');
    
    for (const user of res.rows) {
      // Derive name from email prefix
      // Example: sanjana.viswanathan@gmail.com -> Sanjana Viswanathan
      const prefix = user.email.split('@')[0];
      const newName = prefix
        .split(/[._-]/)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
      
      if (user.name !== newName) {
        console.log(`Updating ID ${user.id}: "${user.name}" -> "${newName}"`);
        await pool.query('UPDATE users SET name = $1 WHERE id = $2', [newName, user.id]);
      }
    }
    
    console.log('✅ All existing user names have been updated.');
  } catch (err) {
    console.error('❌ Error updating names:', err);
  } finally {
    await pool.end();
  }
}

fixUserNames();
