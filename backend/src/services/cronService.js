const cron = require('node-cron');
const pool = require('../config/db');
const { sendMail, templates } = require('./emailService');

// Run every day at 9:00 AM
cron.schedule('0 9 * * *', async () => {
  console.log('⏰ Running daily reminder checks...');
  
  try {
    // Find users who were enrolled > 3 days ago but haven't completed any progress
    const result = await pool.query(`
      SELECT u.name, u.email, b.name as batch_name
      FROM enrollments e
      JOIN users u ON e.user_id = u.id
      JOIN batches b ON e.batch_id = b.id
      WHERE e.status = 'active'
      AND e.enrolled_at < NOW() - INTERVAL '3 days'
      AND NOT EXISTS (
        SELECT 1 FROM progress p 
        WHERE p.user_id = e.user_id 
        AND p.batch_id = e.batch_id 
        AND p.status = 'completed'
      )
    `);

    for (const row of result.rows) {
      const emailContent = templates.reminder(row.name, row.batch_name, process.env.FRONTEND_URL);
      await sendMail({ to: row.email, ...emailContent });
    }
    
    console.log(`✅ Sent ${result.rows.length} reminders.`);
  } catch (err) {
    console.error('❌ Cron Job Error:', err);
  }
});
