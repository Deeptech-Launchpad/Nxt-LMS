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

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
const uploadDir = path.join(__dirname, '../', process.env.UPLOAD_DIR || 'uploads');
const certDir = path.join(__dirname, '../', process.env.CERT_DIR || 'certificates');

if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
if (!fs.existsSync(certDir)) fs.mkdirSync(certDir, { recursive: true });

app.use('/uploads', express.static(uploadDir));
app.use('/certificates', express.static(certDir));

// Certificate Download by UUID — always regenerate with latest design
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


// Routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api', lessonRoutes);

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: err.message || 'Something went wrong!' });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`🚀 LMS Server running on port ${PORT}`);
});

