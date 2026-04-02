const { Pool } = require('pg');
const { generateCertificate } = require('./src/services/certificateService');
const fs = require('fs');
const path = require('path');

const pool = new Pool({ connectionString: 'postgresql://postgres:deeptech@localhost:5432/Rag_system_db' });

async function regenerateCert() {
  // Get the existing certificate
  const certRes = await pool.query(`
    SELECT cer.*, u.name as user_name, b.name as batch_name, e.completed_at
    FROM certificates cer
    JOIN users u ON cer.user_id = u.id
    JOIN batches b ON cer.batch_id = b.id
    JOIN enrollments e ON e.user_id = cer.user_id AND e.batch_id = cer.batch_id
    ORDER BY cer.id DESC
  `);

  if (certRes.rows.length === 0) {
    console.log('No certificates found in DB!');
    await pool.end();
    return;
  }

  for (const cert of certRes.rows) {
    console.log(`\nProcessing cert #${cert.id} for user: "${cert.user_name}", batch: "${cert.batch_name}"`);
    const certDir = path.join(__dirname, 'certificates');
    const existingPath = path.join(certDir, cert.file_url.replace('/certificates/', ''));
    
    // Check existing file size
    if (fs.existsSync(existingPath)) {
      const stat = fs.statSync(existingPath);
      console.log(`  Existing PDF size: ${stat.size} bytes`);
      if (stat.size > 10000) {
        console.log('  PDF looks good, skipping regeneration');
        continue;
      }
    }

    console.log(`  Regenerating PDF for "${cert.user_name}"...`);
    try {
      const result = await generateCertificate({
        userName: cert.user_name,
        batchName: cert.batch_name,
        completionDate: cert.issued_at || new Date()
      });

      // Move/rename to use existing UUID (so DB record stays valid)
      const newPath = path.join(certDir, result.fileName);
      if (result.filePath !== existingPath) {
        // Update the DB to point to the new file
        await pool.query(
          'UPDATE certificates SET file_url = $1 WHERE id = $2',
          [result.fileName, cert.id]
        );
        console.log(`  Updated DB file_url to: ${result.fileName}`);
        
        // Remove the old file if it exists
        if (fs.existsSync(existingPath) && existingPath !== newPath) {
          fs.unlinkSync(existingPath);
        }
      }

      const newStat = fs.statSync(result.filePath);
      console.log(`  ✅ New PDF created: ${result.fileName} (${newStat.size} bytes)`);
      console.log(`  Certificate UUID in DB: ${cert.certificate_uuid}`);
      console.log(`  Download URL: http://localhost:5001/api/certificates/download/${cert.certificate_uuid}`);
    } catch (err) {
      console.error(`  ❌ Error regenerating: ${err.message}`);
    }
  }

  await pool.end();
}

regenerateCert().catch(e => { console.error(e); process.exit(1); });
