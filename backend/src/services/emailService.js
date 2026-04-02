const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }
  return transporter;
}

async function sendMail({ to, subject, html }) {
  if (!process.env.EMAIL_USER || process.env.EMAIL_USER === 'your_email@gmail.com') {
    console.log(`[EMAIL SKIPPED] To: ${to} | Subject: ${subject}`);
    return;
  }
  try {
    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
    });
    console.log(`✉️  Email sent to ${to}: ${info.messageId}`);
  } catch (err) {
    console.error(`❌ Email error to ${to}:`, err.message);
  }
}

const templates = {
  enrollment: (userName, batchName, frontendUrl) => ({
    subject: `You've been enrolled in ${batchName}`,
    html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;background:#f8fafc;border-radius:12px;">
      <h2 style="color:#1e40af;">Welcome to LMS Platform 🎓</h2>
      <p>Hi <strong>${userName}</strong>,</p>
      <p>You have been enrolled in the batch: <strong>${batchName}</strong>.</p>
      <p>Login to start learning and view your course schedule.</p>
      <a href="${frontendUrl}/user/dashboard" style="display:inline-block;background:#1e40af;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px;">Start Learning →</a>
      <p style="margin-top:24px;color:#64748b;font-size:13px;">LMS Employee Training Platform</p>
    </div>`,
  }),

  result_pass: (userName, courseName, score) => ({
    subject: `✅ Congratulations! You passed ${courseName}`,
    html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;background:#f0fdf4;border-radius:12px;">
      <h2 style="color:#16a34a;">Assessment Passed! 🎉</h2>
      <p>Hi <strong>${userName}</strong>,</p>
      <p>You scored <strong>${score}%</strong> on the assessment for <strong>${courseName}</strong>.</p>
      <p>The next course in your learning path is now unlocked. Keep it up!</p>
    </div>`,
  }),

  result_fail: (userName, courseName, score) => ({
    subject: `Assessment Result for ${courseName}`,
    html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;background:#fff7ed;border-radius:12px;">
      <h2 style="color:#ea580c;">Assessment Result</h2>
      <p>Hi <strong>${userName}</strong>,</p>
      <p>You scored <strong>${score}%</strong> on the assessment for <strong>${courseName}</strong>. The passing score is 80%.</p>
      <p>Don't worry — your HR team has been alerted and will assign extra support material to help you prepare for a re-attempt.</p>
    </div>`,
  }),

  hr_alert: (userName, courseName, score, hrEmail) => ({
    subject: `⚠️ Alert: ${userName} failed assessment for ${courseName}`,
    html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;background:#fef2f2;border-radius:12px;">
      <h2 style="color:#dc2626;">Assessment Failure Alert</h2>
      <p>Hi HR Team,</p>
      <p><strong>${userName}</strong> scored <strong>${score}%</strong> on the assessment for <strong>${courseName}</strong>.</p>
      <p>Please login to assign an extra support course to this learner.</p>
    </div>`,
  }),

  extra_course: (userName, courseName) => ({
    subject: `📚 Extra support course assigned: ${courseName}`,
    html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;background:#f8fafc;border-radius:12px;">
      <h2 style="color:#7c3aed;">New Course Assigned</h2>
      <p>Hi <strong>${userName}</strong>,</p>
      <p>Your HR team has assigned an extra support course <strong>${courseName}</strong> to help you prepare for re-assessment.</p>
      <p>Login to your dashboard to access this course.</p>
    </div>`,
  }),

  certificate: (userName, batchName, certUrl) => ({
    subject: `🏆 Certificate Issued: ${batchName}`,
    html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;background:#f0fdf4;border-radius:12px;">
      <h2 style="color:#16a34a;">Congratulations! 🎓</h2>
      <p>Hi <strong>${userName}</strong>,</p>
      <p>You have successfully completed <strong>${batchName}</strong>!</p>
      <p>Your certificate has been generated and is available for download.</p>
      <a href="${certUrl}" style="display:inline-block;background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px;">Download Certificate →</a>
    </div>`,
  }),

  reminder: (userName, batchName, frontendUrl) => ({
    subject: `Reminder: Start your learning in ${batchName}`,
    html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;background:#f8fafc;border-radius:12px;">
      <h2 style="color:#1e40af;">Don't forget to start learning!</h2>
      <p>Hi <strong>${userName}</strong>,</p>
      <p>You were enrolled in <strong>${batchName}</strong> 3 days ago but haven't started yet.</p>
      <p>Your learning journey is waiting! Login now to begin your first course.</p>
      <a href="${frontendUrl}/user/dashboard" style="display:inline-block;background:#1e40af;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px;">Start Now →</a>
    </div>`,
  }),
};

module.exports = { sendMail, templates };
