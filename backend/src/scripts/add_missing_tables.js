/**
 * Safe additive migration — creates ONLY the missing tables.
 * Does NOT drop any existing tables or data.
 * Run once on the live server: node src/scripts/add_missing_tables.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function addMissingTables() {
  const client = await pool.connect();
  try {
    console.log('🚀 Adding missing tables (safe, no data loss)...');

    await client.query(`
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
    `);

    console.log('✅ Missing tables created successfully!');
    console.log('   - chapters');
    console.log('   - lessons');
    console.log('   - lesson_progress');
    console.log('   - knowledge_checks');
    console.log('   - knowledge_check_attempts');
  } catch (err) {
    console.error('❌ Error adding tables:', err.message);
    throw err;
  } finally {
    client.release();
    pool.end();
  }
}

addMissingTables();
