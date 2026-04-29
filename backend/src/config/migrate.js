require('dotenv').config();
const pool = require('./db');

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🚀 Running migrations (Full Clean)...');

    await client.query(`
      DROP TABLE IF EXISTS announcements, validation, submissions, questions, assessments, batch_courses, eligibility, progress, certificates, notifications, extra_courses, enrollments, batches, courses, users CASCADE;

      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL CHECK (role IN ('hr', 'sme', 'trainer', 'user')),
        department VARCHAR(255),
        designation VARCHAR(255),
        location VARCHAR(255),
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS courses (
        id SERIAL PRIMARY KEY,
        title VARCHAR(500) NOT NULL,
        description TEXT,
        category VARCHAR(255),
        file_url VARCHAR(1000),
        file_type VARCHAR(255),
        original_name VARCHAR(500),
        duration_minutes INTEGER DEFAULT 0,
        uploaded_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS chapters (
        id SERIAL PRIMARY KEY,
        course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
        title VARCHAR(500) NOT NULL,
        description TEXT,
        order_number INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS lessons (
        id SERIAL PRIMARY KEY,
        chapter_id INTEGER REFERENCES chapters(id) ON DELETE CASCADE,
        title VARCHAR(500) NOT NULL,
        type VARCHAR(50) DEFAULT 'pdf' CHECK (type IN ('pdf', 'video', 'text', 'ppt', 'doc')),
        file_url VARCHAR(1000),
        youtube_url VARCHAR(1000),
        content_text TEXT,
        duration_minutes INTEGER DEFAULT 0,
        order_number INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS lesson_progress (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
        is_completed BOOLEAN DEFAULT FALSE,
        completed_at TIMESTAMP,
        UNIQUE(user_id, lesson_id)
      );

      CREATE TABLE IF NOT EXISTS knowledge_checks (
        id SERIAL PRIMARY KEY,
        chapter_id INTEGER REFERENCES chapters(id) ON DELETE CASCADE,
        question_text TEXT NOT NULL,
        options JSONB NOT NULL,
        correct_answer VARCHAR(10),
        order_number INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS knowledge_check_attempts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        chapter_id INTEGER REFERENCES chapters(id) ON DELETE CASCADE,
        score INTEGER DEFAULT 0,
        total INTEGER DEFAULT 0,
        is_passed BOOLEAN DEFAULT FALSE,
        attempted_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS batches (
        id SERIAL PRIMARY KEY,
        name VARCHAR(500) NOT NULL,
        description TEXT,
        start_date DATE NOT NULL,
        end_date DATE,
        created_by INTEGER REFERENCES users(id),
        status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'completed', 'archived')),
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS eligibility (
        id SERIAL PRIMARY KEY,
        batch_id INTEGER REFERENCES batches(id) ON DELETE CASCADE,
        criteria_json JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS batch_courses (
        id SERIAL PRIMARY KEY,
        batch_id INTEGER REFERENCES batches(id) ON DELETE CASCADE,
        course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
        order_number INTEGER NOT NULL,
        UNIQUE(batch_id, order_number)
      );

      CREATE TABLE IF NOT EXISTS enrollments (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        batch_id INTEGER REFERENCES batches(id),
        status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'dropped')),
        enrolled_at TIMESTAMP DEFAULT NOW(),
        completed_at TIMESTAMP,
        UNIQUE(user_id, batch_id)
      );

      CREATE TABLE IF NOT EXISTS assessments (
        id SERIAL PRIMARY KEY,
        course_id INTEGER REFERENCES courses(id),
        title VARCHAR(500) NOT NULL,
        duration_minutes INTEGER DEFAULT 30,
        passing_score INTEGER DEFAULT 80,
        max_attempts INTEGER DEFAULT 3,
        mcq_count INTEGER,
        desc_2m_count INTEGER,
        desc_5m_count INTEGER,
        rule_counts JSONB DEFAULT '{}',
        created_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS questions (
        id SERIAL PRIMARY KEY,
        assessment_id INTEGER REFERENCES assessments(id) ON DELETE CASCADE,
        question_text TEXT NOT NULL,
        options JSONB NOT NULL,
        correct_answer VARCHAR(10),
        type VARCHAR(20) DEFAULT 'mcq',
        subject VARCHAR(255),
        marks NUMERIC(5,2) DEFAULT 1,
        order_number INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS submissions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        assessment_id INTEGER REFERENCES assessments(id),
        score NUMERIC(5,2),
        mcq_score NUMERIC(5,2),
        total_marks INTEGER,
        obtained_marks NUMERIC(5,2),
        attempt_number INTEGER DEFAULT 1,
        answers JSONB,
        time_taken_seconds INTEGER,
        answered_count INTEGER,
        not_attended_count INTEGER,
        sme_claimed_at TIMESTAMP,
        claimed_by_sme_id INTEGER REFERENCES users(id),
        trainer_claimed_at TIMESTAMP,
        claimed_by_trainer_id INTEGER REFERENCES users(id),
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
        submitted_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS validation (
        id SERIAL PRIMARY KEY,
        submission_id INTEGER REFERENCES submissions(id),
        trainer_id INTEGER REFERENCES users(id),
        status VARCHAR(50) CHECK (status IN ('approved', 'rejected')),
        feedback TEXT,
        validated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS progress (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        course_id INTEGER REFERENCES courses(id),
        batch_id INTEGER REFERENCES batches(id),
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
        started_at TIMESTAMP,
        completed_at TIMESTAMP,
        UNIQUE(user_id, course_id, batch_id)
      );

      CREATE TABLE IF NOT EXISTS certificates (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        batch_id INTEGER REFERENCES batches(id),
        certificate_uuid VARCHAR(100) UNIQUE,
        issued_at TIMESTAMP DEFAULT NOW(),
        file_url VARCHAR(1000),
        UNIQUE(user_id, batch_id)
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        message TEXT NOT NULL,
        type VARCHAR(100),
        link VARCHAR(500),
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS extra_courses (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        course_id INTEGER REFERENCES courses(id),
        batch_id INTEGER REFERENCES batches(id),
        assigned_by INTEGER REFERENCES users(id),
        reason TEXT,
        status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        title VARCHAR(500) NOT NULL,
        message TEXT NOT NULL,
        created_by INTEGER REFERENCES users(id),
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    console.log('✅ All tables created successfully');
  } catch (err) {
    console.error('❌ Migration error:', err);
    throw err;
  } finally {
    client.release();
    pool.end();
  }
}

migrate();
