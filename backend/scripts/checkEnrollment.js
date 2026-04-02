require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function retriggerEnrollment() {
  try {
    // Get all batches
    const batches = await pool.query(`
      SELECT b.id, b.name, e.criteria_json 
      FROM batches b
      LEFT JOIN eligibility e ON b.id = e.batch_id
      ORDER BY b.created_at DESC
    `);

    console.log(`Found ${batches.rows.length} batch(es):\n`);
    
    for (const batch of batches.rows) {
      const criteria = batch.criteria_json;
      console.log(`📦 Batch: "${batch.name}" (ID: ${batch.id})`);
      console.log(`   Criteria: ${JSON.stringify(criteria)}`);

      // Build ILIKE query
      let query = "SELECT id, name, email, department, designation FROM users WHERE role = 'user'";
      const params = [];

      if (criteria) {
        if (criteria.department && criteria.department.trim()) {
          params.push(`%${criteria.department.trim()}%`);
          query += ` AND department ILIKE $${params.length}`;
        }
        if (criteria.designation && criteria.designation.trim()) {
          const designations = criteria.designation.split(',').map(d => d.trim()).filter(Boolean);
          if (designations.length === 1) {
            params.push(`%${designations[0]}%`);
            query += ` AND designation ILIKE $${params.length}`;
          } else if (designations.length > 1) {
            const conditions = designations.map(d => {
              params.push(`%${d}%`);
              return `designation ILIKE $${params.length}`;
            });
            query += ` AND (${conditions.join(' OR ')})`;
          }
        }
        if (criteria.location && criteria.location.trim()) {
          params.push(`%${criteria.location.trim()}%`);
          query += ` AND location ILIKE $${params.length}`;
        }
      }

      const matchingUsers = await pool.query(query, params);
      console.log(`   ✅ Matching users: ${matchingUsers.rows.length}`);
      matchingUsers.rows.forEach(u => console.log(`      - ${u.name} (${u.email}) | ${u.department} | ${u.designation}`));
      console.log();
    }

    await pool.end();
  } catch (err) {
    console.error('Error:', err.message);
    await pool.end();
  }
}

retriggerEnrollment();
