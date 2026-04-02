const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function cleanDuplicates() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const res = await client.query(`
      SELECT name, array_agg(id ORDER BY id ASC) as ids
      FROM batches
      GROUP BY name
      HAVING count(*) > 1
    `);
    
    if (res.rows.length === 0) {
      console.log('No duplicate batches found based on exact batch name.');
      await client.query('ROLLBACK');
      return;
    }
    
    let totalDeleted = 0;
    
    for (const row of res.rows) {
      const allIds = row.ids;
      const keepId = allIds[0];
      const deleteIds = allIds.slice(1);
      
      console.log(`\nFound duplicate batches for "${row.name}".`);
      console.log(`Keeping original Batch ID: ${keepId}. Deleting Duplicate Batch IDs: ${deleteIds.join(', ')}`);
      
      for (const delId of deleteIds) {
        await client.query('DELETE FROM certificates WHERE batch_id = $1', [delId]);
        await client.query('DELETE FROM progress WHERE batch_id = $1', [delId]);
        await client.query('DELETE FROM enrollments WHERE batch_id = $1', [delId]);
        await client.query('DELETE FROM batch_courses WHERE batch_id = $1', [delId]);
        await client.query('DELETE FROM eligibility WHERE batch_id = $1', [delId]);
        await client.query('DELETE FROM batches WHERE id = $1', [delId]);
        
        console.log(`Deleted Batch ID ${delId} and all its related records.`);
        totalDeleted++;
      }
    }
    
    await client.query('COMMIT');
    console.log(`\n✅ Successfully deleted ${totalDeleted} duplicate batches! Check the UI!`);
    
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error cleaning duplicate batches:', err);
  } finally {
    client.release();
    pool.end();
  }
}

cleanDuplicates();
