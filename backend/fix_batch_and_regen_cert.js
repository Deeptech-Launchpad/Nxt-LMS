const { Pool } = require('pg');
const { generateCertificate } = require('./src/services/certificateService');
const fs = require('fs');
const path = require('path');

const pool = new Pool({ connectionString: 'postgresql://postgres:deeptech@localhost:5432/Rag_system_db' });

async function fixBatchAndRegen() {
  const client = await pool.connect();
  try {
    // 1. Check existing batches
    const batches = await client.query('SELECT * FROM batches');
    console.log('Current batches in DB:');
    batches.rows.forEach(b => console.log(` - ID: ${b.id}, Name: "${b.name}"`));

    // 2. Update the specific batch that has "2024"
    const updateRes = await client.query(
      `UPDATE batches SET name = REPLACE(name, ' 2024', '') WHERE name LIKE '%2024%' RETURNING id, name`
    );
    
    if (updateRes.rows.length > 0) {
      console.log(`\nUpdated batch names:`);
      updateRes.rows.forEach(b => console.log(` - Batch ID ${b.id} is now: "${b.name}"`));
    } else {
      console.log('\nNo batches found with "2024".');
    }

    // 3. Regenerate the certificate for Saranya
    const certRes = await client.query(`
      SELECT cer.*, u.name as user_name, b.name as batch_name, e.completed_at
      FROM certificates cer
      JOIN users u ON cer.user_id = u.id
      JOIN batches b ON cer.batch_id = b.id
      JOIN enrollments e ON e.user_id = cer.user_id AND e.batch_id = cer.batch_id
      WHERE u.name = 'Saranya' OR u.email = 'dtlpsaranya@gmail.com'
      ORDER BY cer.id DESC LIMIT 1
    `);

    if (certRes.rows.length === 0) {
      console.log('Could not find Saranya\'s certificate.');
      return;
    }

    const cert = certRes.rows[0];
    console.log(`\nRegenerating PDF for "${cert.user_name}" with batch "${cert.batch_name}"...`);
    
    const result = await generateCertificate({
      userName: cert.user_name,
      batchName: cert.batch_name,
      completionDate: cert.issued_at || new Date()
    });

    // Update the DB to point to the new file
    await client.query(
      'UPDATE certificates SET file_url = $1 WHERE id = $2',
      [result.fileName, cert.id]
    );

    const certDir = path.join(__dirname, 'certificates');
    const existingPath = path.join(certDir, cert.file_url.replace('/certificates/', ''));
    const newPath = path.join(certDir, result.fileName);

    // Remove the old file if it exists
    if (fs.existsSync(existingPath) && existingPath !== newPath) {
      fs.unlinkSync(existingPath);
    }

    console.log(`✅ New PDF created: ${result.fileName}`);
    console.log(`Download URL: http://localhost:5001/api/certificates/download/${cert.certificate_uuid}`);

  } catch (err) {
    console.error('Error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

fixBatchAndRegen();
