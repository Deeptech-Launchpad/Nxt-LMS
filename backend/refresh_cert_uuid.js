const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');
const pool = new Pool({ connectionString: 'postgresql://postgres:deeptech@localhost:5432/Rag_system_db' });

async function refeshUuid() {
  const newUuid = uuidv4();
  console.log(`Generating new UUID: ${newUuid}`);
  
  const res = await pool.query(
    'UPDATE certificates SET certificate_uuid = $1 WHERE user_id = 4 RETURNING id, certificate_uuid',
    [newUuid]
  );
  
  if (res.rows.length > 0) {
    console.log(`✅ Updated certificate ID ${res.rows[0].id} with new UUID: ${res.rows[0].certificate_uuid}`);
  } else {
    console.log('❌ No certificate found for user ID 4.');
  }
  
  await pool.end();
}

refeshUuid().catch(e => { console.error(e); process.exit(1); });
