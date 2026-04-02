const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://postgres:deeptech@localhost:5432/Rag_system_db' });

async function check() {
  console.log('=== Batches ===');
  const batches = await pool.query('SELECT * FROM batches');
  console.log(JSON.stringify(batches.rows, null, 2));

  console.log('\n=== Certificates for Saranya (User ID 4) ===');
  const certs = await pool.query(`
    SELECT c.*, b.name as batch_name 
    FROM certificates c 
    JOIN batches b ON c.batch_id = b.id 
    WHERE c.user_id = 4
  `);
  console.log(JSON.stringify(certs.rows, null, 2));

  console.log('\n=== Table Constraints for Certificates ===');
  const constraints = await pool.query(`
    SELECT conname, pg_get_constraintdef(c.oid)
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE n.nspname = 'public' AND conrelid = 'certificates'::regclass;
  `);
  console.log(JSON.stringify(constraints.rows, null, 2));

  await pool.end();
}

check().catch(e => { console.error(e); process.exit(1); });
