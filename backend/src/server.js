require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const pool = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const courseRoutes = require('./routes/courseRoutes');
const batchRoutes = require('./routes/batchRoutes');
const assessmentRoutes = require('./routes/assessmentRoutes');
const userRoutes = require('./routes/userRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const lessonRoutes = require('./routes/lessonRoutes');

const app = express();

// ─── Security Headers ────────────────────────────────────────────────────────
// Allow Google Identity Services popup to postMessage back to our window.
// Without this, the browser blocks the popup with "Cross-Origin-Opener-Policy
// would block the window.postMessage call" and Google login fails.
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none');
  next();
});

// ─── CORS ────────────────────────────────────────────────────────────────────
// Allow both local development and the live Hostiger server
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://72.61.245.208:3000',
  'http://lms.altiusnxt.tech',
  'https://lms.altiusnxt.tech',
];
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`CORS policy: origin ${origin} not allowed`));
  },
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Static File Directories ─────────────────────────────────────────────────
const uploadDir = path.join(__dirname, '../', process.env.UPLOAD_DIR || 'uploads');
const certDir = path.join(__dirname, '../', process.env.CERT_DIR || 'certificates');

if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
if (!fs.existsSync(certDir)) fs.mkdirSync(certDir, { recursive: true });

app.use('/uploads', express.static(uploadDir));
app.use('/certificates', express.static(certDir));

// ─── Serve React Frontend Build ───────────────────────────────────────────────
// The frontend is built into backend/public/ via vite.config.js
const publicDir = path.join(__dirname, '../public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}

// ─── Certificate Download ─────────────────────────────────────────────────────
app.get('/api/certificates/download/:uuid', async (req, res) => {
  try {
    const { uuid } = req.params;
    const result = await pool.query(
      `SELECT c.certificate_uuid, c.file_url, u.name AS user_name, b.name AS batch_name, c.issued_at
       FROM certificates c
       JOIN users u ON u.id = c.user_id
       JOIN batches b ON b.id = c.batch_id
       WHERE c.certificate_uuid = $1`,
      [uuid]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Certificate not found' });

    const row = result.rows[0];

    // Always regenerate to use the latest design
    const { generateCertificate } = require('./services/certificateService');
    const { filePath } = await generateCertificate({
      userName:       row.user_name,
      batchName:      row.batch_name,
      completionDate: row.issued_at,
    });

    res.download(filePath, `certificate_${uuid}.pdf`);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error downloading certificate' });
  }
});


// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api', lessonRoutes);

// ─── React Router Fallback ────────────────────────────────────────────────────
// For any non-API route, serve index.html so React Router handles navigation
app.get('*', (req, res) => {
  const indexFile = path.join(__dirname, '../public/index.html');
  if (fs.existsSync(indexFile)) {
    res.sendFile(indexFile);
  } else {
    res.status(404).json({ message: 'Frontend not built. Run: cd frontend && npm run build' });
  }
});

// ─── Error Handling ───────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: err.message || 'Something went wrong!' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 LMS Server running on port ${PORT}`);
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Live:    http://72.61.245.208:${PORT}`);
});
