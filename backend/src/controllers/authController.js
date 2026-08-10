const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const nodemailer = require('nodemailer');
const pool = require('../config/db');

const client = new OAuth2Client(process.env.VITE_GOOGLE_CLIENT_ID);

const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Helper function to check roles from comma-separated .env variables
const getAssignedRole = (email) => {
  const hrEmails = (process.env.DEFAULT_HR_EMAIL || '').split(',').map(e => e.trim());
  const smeEmails = (process.env.DEFAULT_SME_EMAIL || '').split(',').map(e => e.trim());
  const trainerEmails = (process.env.DEFAULT_TRAINER_EMAIL || '').split(',').map(e => e.trim());

  if (hrEmails.includes(email)) return 'hr';
  if (smeEmails.includes(email)) return 'sme';
  if (trainerEmails.includes(email)) return 'trainer';
  return 'user';
};

exports.googleLogin = async (req, res) => {
  const { idToken } = req.body;

  try {
    const clientId = (process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    console.log('====== Google Login Debug ======');
    console.log('Client ID from ENV:', clientId || '⚠️  MISSING!');
    console.log('idToken received?', !!idToken);
    console.log('idToken length:', idToken?.length);
    console.log('idToken preview:', idToken?.substring(0, 80) + '...');

    if (!idToken) {
      return res.status(400).json({ message: 'No token received from Google' });
    }
    if (!clientId) {
      return res.status(500).json({ message: 'Server misconfiguration: missing VITE_GOOGLE_CLIENT_ID' });
    }

    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken,
        audience: clientId,
      });
    } catch (verifyErr) {
      console.error('❌ verifyIdToken FAILED!');
      console.error('  Error message:', verifyErr.message);
      console.error('  Error code:', verifyErr.code);
      console.error('  Full error:', verifyErr);
      return res.status(401).json({ 
        message: 'Google token verification failed',
        detail: verifyErr.message 
      });
    }

    const payload = ticket.getPayload();
    const { email, name, picture } = payload;
    console.log('✅ Token Verified. Email:', email);

    // 1. Check if user exists in DB, or create them
    let result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

    if (result.rows.length > 1) {
      return res.status(409).json({
        message: 'Multiple accounts use this email. Please sign in with your User ID and password instead.'
      });
    }

    let user = result.rows[0];

    if (!user) {
      console.log('Creating new Google user:', email);
      // Google users have no password — generate a random unusable hash to satisfy NOT NULL constraint
      const randomPasswordHash = await bcrypt.hash(require('crypto').randomUUID(), 10);
      result = await pool.query(
        'INSERT INTO users (name, email, password_hash, role, department, designation) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
        [name, email, randomPasswordHash, 'user', 'General', 'Employee']

      );
      user = result.rows[0];
    }

    if (!user.is_active) {
      return res.status(403).json({ message: 'This account has been deactivated' });
    }

    // 2. Dynamic Role Assignment based on .env
    let assignedRole = getAssignedRole(user.email);

    if (user.role !== assignedRole) {
      await pool.query('UPDATE users SET role = $1 WHERE id = $2', [assignedRole, user.id]);
      user.role = assignedRole;
    }

    console.log('Role assigned:', assignedRole);

    // 3. Generate JWT
    const token = jwt.sign(
      { id: user.id, role: assignedRole, name: user.name, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: assignedRole,
        department: user.department,
        designation: user.designation,
        picture
      }
    });
  } catch (err) {
    console.error('❌ GOOGLE AUTH UNEXPECTED ERROR:', err.message);
    console.error('ERROR STACK:', err.stack);
    res.status(500).json({
      message: 'Unexpected server error during Google auth',
      detail: err.message,
      hint: 'Check that VITE_GOOGLE_CLIENT_ID is set, and that the users table has the department and designation columns (run db migrations).'
    });
  }
};

exports.requestOtp = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 1) {
      return res.status(409).json({
        message: 'Multiple accounts use this email. Please sign in with your User ID and password instead.'
      });
    }

    // Generate a 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Delete any existing OTP for this email
    await pool.query('DELETE FROM otps WHERE email = $1', [email]);
    
    // Store new OTP
    await pool.query(
      'INSERT INTO otps (email, otp, expires_at) VALUES ($1, $2, $3)',
      [email, otp, expiresAt]
    );

    // Send email
    const mailOptions = {
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: email,
      subject: 'LMS Platform Login Verification Code',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #0f172a;">LMS Login Code</h2>
          <p>Your verification code is:</p>
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #4f46e5; margin: 20px 0;">${otp}</div>
          <p>This code will expire in 5 minutes.</p>
          <p>If you didn't request this, please ignore this email.</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json({ message: 'OTP sent successfully' });

  } catch (err) {
    console.error('Error in requestOtp:', err);
    console.error(err.stack); // Added to see deeper error
    res.status(500).json({ message: 'Failed to send OTP', error: err.message });
  }
};

exports.verifyOtp = async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ message: 'Email and OTP are required' });
  }

  try {
    // Verify OTP
    const resultOtp = await pool.query(
      'SELECT * FROM otps WHERE email = $1 AND otp = $2 AND expires_at > NOW()',
      [email, otp]
    );

    if (resultOtp.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid or expired OTP' });
    }

    // OTP is valid, delete it
    await pool.query('DELETE FROM otps WHERE email = $1', [email]);

    // Proceed with Login/Registration (similar to Google Auth logic)
    let resultUser = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

    if (resultUser.rows.length > 1) {
      return res.status(409).json({
        message: 'Multiple accounts use this email. Please sign in with your User ID and password instead.'
      });
    }

    let user = resultUser.rows[0];

    if (!user) {
      console.log('Creating new OTP user:', email);
      // Fallback name if HR hasn't created them
      const name = email.split('@')[0];

      const randomPasswordHash = await bcrypt.hash(require('crypto').randomUUID(), 10);
      resultUser = await pool.query(
        'INSERT INTO users (name, email, password_hash, role, department, designation) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
        [name, email, randomPasswordHash, 'user', 'General', 'Employee']
      );
      user = resultUser.rows[0];
    }

    if (!user.is_active) {
      return res.status(403).json({ message: 'This account has been deactivated' });
    }

    // Dynamic Role Assignment based on .env
    let assignedRole = getAssignedRole(user.email);

    if (user.role !== assignedRole) {
      await pool.query('UPDATE users SET role = $1 WHERE id = $2', [assignedRole, user.id]);
      user.role = assignedRole;
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, role: assignedRole, name: user.name, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: assignedRole,
        department: user.department,
        designation: user.designation
      }
    });

  } catch (err) {
    console.error('Error in verifyOtp:', err);
    res.status(500).json({ message: 'Unexpected server error during validation' });
  }
};

exports.login = async (req, res) => {
  const { userId, password } = req.body;

  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.is_active) {
      return res.status(403).json({ message: 'This account has been deactivated' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Dynamic Role Assignment based on .env
    let assignedRole = getAssignedRole(user.email);

    if (user.role !== assignedRole) {
      await pool.query('UPDATE users SET role = $1 WHERE id = $2', [assignedRole, user.id]);
      user.role = assignedRole;
    }

    const token = jwt.sign(
      { id: user.id, role: assignedRole, name: user.name, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: assignedRole,
        department: user.department,
        designation: user.designation
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, department, designation FROM users WHERE id = $1',
      [req.user.id]
    );
    const user = result.rows[0];
    
    if (user) {
      // Dynamic Role Assignment based on .env for session persistence
      let assignedRole = getAssignedRole(user.email);
      
      user.role = assignedRole;
    }
    
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
