require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./db');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('🌱 Seeding database...');
    const hash = await bcrypt.hash('Admin@123', 10);

    // Seed users (take the first email if comma-separated values are used)
    const hrEmail = (process.env.DEFAULT_HR_EMAIL || 'hr@lms.com').split(',')[0].trim();
    const smeEmail = (process.env.DEFAULT_SME_EMAIL || 'sme@lms.com').split(',')[0].trim();
    const trainerEmail = (process.env.DEFAULT_TRAINER_EMAIL || 'trainer@lms.com').split(',')[0].trim();
    const userEmail = (process.env.DEFAULT_USER_EMAIL || 'user@lms.com').split(',')[0].trim();

    // email is no longer UNIQUE (accounts can share a reused email), so this
    // can't rely on ON CONFLICT (email) anymore — skip rows that already exist.
    const seedUsers = [
      { name: 'HR Manager',    email: hrEmail,        role: 'hr',      department: 'Human Resources', designation: 'HR Manager',       location: 'New York' },
      { name: 'SME Trainer',   email: smeEmail,       role: 'sme',     department: 'Engineering',      designation: 'Senior Engineer',  location: 'San Francisco' },
      { name: 'Lead Trainer',  email: trainerEmail,   role: 'trainer', department: 'Training',          designation: 'Lead Trainer',     location: 'Chicago' },
      { name: 'Learner Alex',  email: userEmail,      role: 'user',    department: 'IT',                designation: 'Junior Developer', location: 'Austin' },
      { name: 'Learner Priya', email: 'user2@lms.com', role: 'user',   department: 'IT',                designation: 'Junior Developer', location: 'Bangalore' },
      { name: 'Learner James', email: 'user3@lms.com', role: 'user',   department: 'Finance',           designation: 'Analyst',          location: 'London' },
    ];

    const existing = await client.query(`SELECT email FROM users WHERE email = ANY($1)`, [seedUsers.map(u => u.email)]);
    const existingEmails = new Set(existing.rows.map(r => r.email));

    for (const u of seedUsers.filter(u => !existingEmails.has(u.email))) {
      await client.query(
        `INSERT INTO users (name, email, password_hash, role, department, designation, location)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [u.name, u.email, hash, u.role, u.department, u.designation, u.location]
      );
    }

    // Seed sample courses
    const smeUserQuery = await client.query(`SELECT id FROM users WHERE email = $1`, [smeEmail]);
    const smeId = smeUserQuery.rows[0]?.id;

    await client.query(`
      INSERT INTO courses (title, description, category, file_url, file_type, original_name, uploaded_by) VALUES
      ('Introduction to JavaScript', 'Fundamentals of JavaScript programming for beginners', 'Programming', '/uploads/sample.pdf', 'pdf', 'intro-js.pdf', $1),
      ('React.js Fundamentals', 'Building modern UIs with React.js', 'Frontend', '/uploads/sample.pdf', 'pdf', 'react-fundamentals.pdf', $1),
      ('Node.js Backend Development', 'Server-side development with Node.js and Express', 'Backend', '/uploads/sample.pdf', 'pdf', 'nodejs-backend.pdf', $1),
      ('Database Design with PostgreSQL', 'Relational database design and SQL queries', 'Database', '/uploads/sample.pdf', 'pdf', 'postgres-design.pdf', $1)
      ON CONFLICT DO NOTHING;
    `, [smeId]);

    // Seed a sample batch
    const batchResult = await client.query(`
      INSERT INTO batches (name, description, start_date, end_date, created_by, status)
      VALUES ('Full-Stack Web Development 2024', 'Comprehensive full-stack training for junior developers', '2024-01-15', '2024-03-15', $1, 'active')
      ON CONFLICT DO NOTHING RETURNING id;
    `, [smeId]);

    if (batchResult.rows.length > 0) {
      const batchId = batchResult.rows[0].id;

      // Seed eligibility
      await client.query(`
        INSERT INTO eligibility (batch_id, criteria_json)
        VALUES ($1, $2)
        ON CONFLICT DO NOTHING;
      `, [batchId, JSON.stringify({ department: 'IT', designation: 'Junior Developer' })]);

      // Map courses to batch
      const courses = await client.query(`SELECT id FROM courses ORDER BY id LIMIT 4`);
      for (let i = 0; i < courses.rows.length; i++) {
        await client.query(`
          INSERT INTO batch_courses (batch_id, course_id, order_number)
          VALUES ($1, $2, $3)
          ON CONFLICT DO NOTHING;
        `, [batchId, courses.rows[i].id, i + 1]);
      }

      // Enroll IT Junior Developers
      const eligibleUsers = await client.query(`
        SELECT id FROM users WHERE department = 'IT' AND designation = 'Junior Developer'
      `);
      for (const u of eligibleUsers.rows) {
        await client.query(`
          INSERT INTO enrollments (user_id, batch_id, status)
          VALUES ($1, $2, 'active')
          ON CONFLICT (user_id, batch_id) DO NOTHING;
        `, [u.id, batchId]);

        // Set first course as in_progress for enrolled users
        if (courses.rows.length > 0) {
          await client.query(`
            INSERT INTO progress (user_id, course_id, batch_id, status, started_at)
            VALUES ($1, $2, $3, 'in_progress', NOW())
            ON CONFLICT (user_id, course_id, batch_id) DO NOTHING;
          `, [u.id, courses.rows[0].id, batchId]);
        }

        // Welcome notification
        await client.query(`
          INSERT INTO notifications (user_id, message, type, link)
          VALUES ($1, 'Welcome! You have been enrolled in Full-Stack Web Development 2024. Click to start learning.', 'enrollment', '/user/dashboard')
        `, [u.id]);
      }

      // Seed sample assessment for first course
      if (courses.rows.length > 0) {
        const assessResult = await client.query(`
          INSERT INTO assessments (course_id, title, duration_minutes, passing_score, max_attempts, created_by)
          VALUES ($1, 'JavaScript Fundamentals Assessment', 30, 80, 3, $2)
          RETURNING id;
        `, [courses.rows[0].id, smeId]);

        const assessId = assessResult.rows[0].id;

        const questions = [
          { q: 'What does "var" keyword do in JavaScript?', opts: ['A: Declares a variable', 'B: Declares a function', 'C: Imports a module', 'D: Creates a class'], ans: 'A' },
          { q: 'Which method is used to add an element to the end of an array?', opts: ['A: push()', 'B: pop()', 'C: shift()', 'D: unshift()'], ans: 'A' },
          { q: 'What is the output of: typeof null?', opts: ['A: null', 'B: undefined', 'C: object', 'D: string'], ans: 'C' },
          { q: 'Which of these is NOT a JavaScript data type?', opts: ['A: Number', 'B: Boolean', 'C: Character', 'D: Symbol'], ans: 'C' },
          { q: 'What does === mean in JavaScript?', opts: ['A: Assignment', 'B: Loose equality', 'C: Strict equality', 'D: Not equal'], ans: 'C' },
        ];

        for (let i = 0; i < questions.length; i++) {
          await client.query(`
            INSERT INTO questions (assessment_id, question_text, options, correct_answer, marks, order_number)
            VALUES ($1, $2, $3, $4, 20, $5);
          `, [assessId, questions[i].q, JSON.stringify(questions[i].opts), questions[i].ans, i + 1]);
        }
      }
    }

    console.log('✅ Database seeded successfully!');
    console.log('');
    console.log('🔑 Demo Credentials:');
    console.log(`   HR:      ${hrEmail}      / Admin@123`);
    console.log(`   SME:     ${smeEmail}     / Admin@123`);
    console.log(`   Trainer: ${trainerEmail} / Admin@123`);
    console.log(`   User:    ${userEmail}    / Admin@123`);
  } catch (err) {
    console.error('❌ Seed error:', err);
    throw err;
  } finally {
    client.release();
    pool.end();
  }
}

seed();
