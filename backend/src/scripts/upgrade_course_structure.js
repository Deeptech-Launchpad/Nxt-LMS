require('dotenv').config({ path: require('path').join(__dirname, '../../', '.env') });
const pool = require('../config/db');

async function upgrade() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('🚀 Starting course structure upgrade migration...');

    // ── 1. Create new tables ─────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS chapters (
        id SERIAL PRIMARY KEY,
        course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
        title VARCHAR(500) NOT NULL,
        description TEXT,
        order_number INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ Table: chapters');

    await client.query(`
      CREATE TABLE IF NOT EXISTS lessons (
        id SERIAL PRIMARY KEY,
        chapter_id INTEGER REFERENCES chapters(id) ON DELETE CASCADE,
        title VARCHAR(500) NOT NULL,
        type VARCHAR(20) NOT NULL CHECK (type IN ('video', 'pdf', 'text')),
        content_text TEXT,
        file_url VARCHAR(1000),
        youtube_url VARCHAR(1000),
        duration_minutes INTEGER DEFAULT 0,
        order_number INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ Table: lessons');

    await client.query(`
      CREATE TABLE IF NOT EXISTS lesson_progress (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
        is_completed BOOLEAN DEFAULT FALSE,
        completed_at TIMESTAMP,
        UNIQUE(user_id, lesson_id)
      );
    `);
    console.log('✅ Table: lesson_progress');

    await client.query(`
      CREATE TABLE IF NOT EXISTS knowledge_checks (
        id SERIAL PRIMARY KEY,
        chapter_id INTEGER REFERENCES chapters(id) ON DELETE CASCADE,
        question_text TEXT NOT NULL,
        options JSONB NOT NULL,
        correct_answer VARCHAR(10) NOT NULL,
        order_number INTEGER DEFAULT 0
      );
    `);
    console.log('✅ Table: knowledge_checks');

    await client.query(`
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
    console.log('✅ Table: knowledge_check_attempts');

    // ── 2. Migrate existing courses ──────────────────────────────────────────
    const courses = await client.query(
      `SELECT id, title, file_url, file_type FROM courses WHERE file_url IS NOT NULL`
    );
    console.log(`\n📦 Migrating ${courses.rows.length} existing courses...`);

    for (const course of courses.rows) {
      // Skip if this course already has a chapter (re-run protection)
      const existing = await client.query(
        `SELECT id FROM chapters WHERE course_id = $1 LIMIT 1`, [course.id]
      );
      if (existing.rows.length > 0) {
        console.log(`⏭  Course ID ${course.id} ("${course.title}") already migrated — skipping`);
        continue;
      }

      // Detect lesson type from MIME type stored in file_type column
      const mt = (course.file_type || '').toLowerCase();
      const lessonType = mt.includes('video') || mt.includes('mp4') ? 'video' : 'pdf';

      // Insert the auto-generated chapter
      const chapterRes = await client.query(
        `INSERT INTO chapters (course_id, title, description, order_number)
         VALUES ($1, 'Course Material', 'Auto-migrated from original single-file course', 1)
         RETURNING id`,
        [course.id]
      );
      const chapterId = chapterRes.rows[0].id;

      // Insert the auto-generated lesson
      await client.query(
        `INSERT INTO lessons (chapter_id, title, type, file_url, order_number)
         VALUES ($1, $2, $3, $4, 1)`,
        [chapterId, course.title, lessonType, course.file_url]
      );

      console.log(`  ✅ Migrated: "${course.title}" (ID ${course.id}) → chapter + ${lessonType} lesson`);
    }

    await client.query('COMMIT');
    console.log('\n🎉 Migration complete! All 5 tables created, existing courses migrated.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', err.message);
    throw err;
  } finally {
    client.release();
    pool.end();
  }
}

upgrade();
