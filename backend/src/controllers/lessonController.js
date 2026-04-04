const pool = require('../config/db');

// ── CHAPTER FUNCTIONS ──

exports.createChapter = async (req, res) => {
  const { courseId } = req.params;
  const { title, description, order_number } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO chapters (course_id, title, description, order_number)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [courseId, title, description, order_number || 1]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error creating chapter' });
  }
};

exports.getChapters = async (req, res) => {
  const { courseId } = req.params;
  try {
    const chaptersRes = await pool.query(
      `SELECT * FROM chapters WHERE course_id = $1 ORDER BY order_number ASC`,
      [courseId]
    );
    const chapters = chaptersRes.rows;

    if (chapters.length === 0) return res.json([]);

    const chapterIds = chapters.map(c => c.id);
    const lessonsRes = await pool.query(
      `SELECT * FROM lessons WHERE chapter_id = ANY($1) ORDER BY order_number ASC`,
      [chapterIds]
    );
    
    // Also attach knowledge check status
    const kcRes = await pool.query(
      `SELECT chapter_id, count(id) as q_count FROM knowledge_checks 
       WHERE chapter_id = ANY($1) GROUP BY chapter_id`,
      [chapterIds]
    );

    const lessonsByChapter = {};
    lessonsRes.rows.forEach(l => {
      if (!lessonsByChapter[l.chapter_id]) lessonsByChapter[l.chapter_id] = [];
      lessonsByChapter[l.chapter_id].push(l);
    });

    const kcByChapter = {};
    kcRes.rows.forEach(k => {
      kcByChapter[k.chapter_id] = parseInt(k.q_count) > 0;
    });

    const result = chapters.map(c => ({
      ...c,
      lessons: lessonsByChapter[c.id] || [],
      has_knowledge_check: kcByChapter[c.id] || false
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error fetching chapters' });
  }
};

exports.updateChapter = async (req, res) => {
  const { chapterId } = req.params;
  const { title, description } = req.body;
  try {
    const result = await pool.query(
      `UPDATE chapters SET title = $1, description = $2 WHERE id = $3 RETURNING *`,
      [title, description, chapterId]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Chapter not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error updating chapter' });
  }
};

exports.deleteChapter = async (req, res) => {
  const { chapterId } = req.params;
  try {
    await pool.query(`DELETE FROM chapters WHERE id = $1`, [chapterId]);
    res.json({ message: 'Chapter deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error deleting chapter' });
  }
};

exports.reorderChapters = async (req, res) => {
  const { courseId } = req.params;
  const { chapters } = req.body; // [{ id, order_number }]
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const c of chapters) {
      await client.query(`UPDATE chapters SET order_number = $1 WHERE id = $2 AND course_id = $3`, 
        [c.order_number, c.id, courseId]);
    }
    await client.query('COMMIT');
    res.json({ message: 'Chapters reordered successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Error reordering chapters' });
  } finally {
    client.release();
  }
};

// ── LESSON FUNCTIONS ──

exports.createLesson = async (req, res) => {
  const { chapterId } = req.params;
  const { title, type, content_text, youtube_url, duration_minutes, order_number } = req.body;
  const file = req.file;
  
  try {
    let fileUrl = null;
    if (file) {
      fileUrl = `/uploads/${file.filename}`;
    }

    const result = await pool.query(
      `INSERT INTO lessons (chapter_id, title, type, content_text, file_url, youtube_url, duration_minutes, order_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [chapterId, title, type, content_text, fileUrl, youtube_url, duration_minutes || 0, order_number || 1]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error creating lesson' });
  }
};

exports.getLesson = async (req, res) => {
  const { lessonId } = req.params;
  try {
    const result = await pool.query(`SELECT * FROM lessons WHERE id = $1`, [lessonId]);
    if (!result.rows.length) return res.status(404).json({ message: 'Lesson not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error fetching lesson' });
  }
};

exports.updateLesson = async (req, res) => {
  const { lessonId } = req.params;
  const { title, content_text, youtube_url, duration_minutes } = req.body;
  try {
    const result = await pool.query(
      `UPDATE lessons 
       SET title = COALESCE($1, title), 
           content_text = COALESCE($2, content_text), 
           youtube_url = COALESCE($3, youtube_url), 
           duration_minutes = COALESCE($4, duration_minutes)
       WHERE id = $5 RETURNING *`,
      [title, content_text, youtube_url, duration_minutes, lessonId]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Lesson not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error updating lesson' });
  }
};

exports.deleteLesson = async (req, res) => {
  const { lessonId } = req.params;
  try {
    await pool.query(`DELETE FROM lessons WHERE id = $1`, [lessonId]);
    res.json({ message: 'Lesson deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error deleting lesson' });
  }
};

exports.reorderLessons = async (req, res) => {
  const { chapterId } = req.params;
  const { lessons } = req.body; // [{ id, order_number }]
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const l of lessons) {
      await client.query(`UPDATE lessons SET order_number = $1 WHERE id = $2 AND chapter_id = $3`, 
        [l.order_number, l.id, chapterId]);
    }
    await client.query('COMMIT');
    res.json({ message: 'Lessons reordered successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Error reordering lessons' });
  } finally {
    client.release();
  }
};

exports.completeLesson = async (req, res) => {
  const { lessonId } = req.params;
  const userId = req.user.id;
  
  try {
    // 1. Mark lesson as complete
    await pool.query(
      `INSERT INTO lesson_progress (user_id, lesson_id, is_completed, completed_at)
       VALUES ($1, $2, TRUE, NOW())
       ON CONFLICT (user_id, lesson_id) 
       DO UPDATE SET is_completed = TRUE, completed_at = NOW()`,
      [userId, lessonId]
    );

    // 2. Fetch chapter_id for this lesson to check remaining lessons
    const lessonRes = await pool.query(`SELECT chapter_id FROM lessons WHERE id = $1`, [lessonId]);
    if (!lessonRes.rows.length) return res.status(404).json({ message: 'Lesson not found' });
    const chapterId = lessonRes.rows[0].chapter_id;

    // 3. Count total lessons & completed lessons in this chapter
    const totalRes = await pool.query(`SELECT count(id) as total FROM lessons WHERE chapter_id = $1`, [chapterId]);
    const completedRes = await pool.query(`
      SELECT count(lp.id) as complete
      FROM lessons l
      JOIN lesson_progress lp ON l.id = lp.lesson_id
      WHERE l.chapter_id = $1 AND lp.user_id = $2 AND lp.is_completed = TRUE
    `, [chapterId, userId]);

    const total = parseInt(totalRes.rows[0].total);
    const completed = parseInt(completedRes.rows[0].complete);

    // 4. Check if knowledge check exists
    const kcRes = await pool.query(`SELECT count(id) as counts FROM knowledge_checks WHERE chapter_id = $1`, [chapterId]);
    const hasKnowledgeCheck = parseInt(kcRes.rows[0].counts) > 0;

    if (completed >= total) {
      if (hasKnowledgeCheck) {
        return res.json({ message: 'Lesson completed', next: 'knowledge_check', chapter_id: chapterId });
      } else {
        return res.json({ message: 'Lesson completed, chapter finished', next: 'next_chapter' });
      }
    } else {
      return res.json({ message: 'Lesson completed', next: 'next_lesson' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error completing lesson' });
  }
};

// ── GET COURSE PROGRESS / STRUCTURE ──

exports.getCourseProgress = async (req, res) => {
  const { courseId } = req.params;
  const userId = req.user.id;
  
  try {
    // Automatically transition to 'in_progress' if they open the course and it is currently 'pending'
    await pool.query(
      `UPDATE progress SET status = 'in_progress', started_at = COALESCE(started_at, NOW())
       WHERE user_id = $1 AND course_id = $2 AND status = 'pending'`,
      [userId, courseId]
    );

    // Get all chapters
    const chaptersRes = await pool.query(`SELECT * FROM chapters WHERE course_id = $1 ORDER BY order_number ASC`, [courseId]);
    const chapters = chaptersRes.rows;
    if (!chapters.length) return res.json({ total_lessons: 0, completed_lessons: 0, percentage: 0, chapters: [] });

    const chapterIds = chapters.map(c => c.id);
    
    // Get all lessons
    const lessonsRes = await pool.query(
      `SELECT l.*, COALESCE(lp.is_completed, FALSE) as is_completed
       FROM lessons l
       LEFT JOIN lesson_progress lp ON l.id = lp.lesson_id AND lp.user_id = $2
       WHERE l.chapter_id = ANY($1)
       ORDER BY l.order_number ASC`,
      [chapterIds, userId]
    );

    // Get all knowledge checks & attempts
    const kcRes = await pool.query(
      `SELECT chapter_id, count(id) as q_count FROM knowledge_checks WHERE chapter_id = ANY($1) GROUP BY chapter_id`,
      [chapterIds]
    );
    const attemptsRes = await pool.query(
      `SELECT chapter_id, is_passed FROM knowledge_check_attempts 
       WHERE user_id = $1 AND chapter_id = ANY($2) AND is_passed = TRUE`,
      [userId, chapterIds]
    );

    const kcMap = {}; kcRes.rows.forEach(k => kcMap[k.chapter_id] = parseInt(k.q_count) > 0);
    const passedMap = {}; attemptsRes.rows.forEach(a => passedMap[a.chapter_id] = true);

    let totalLessons = 0;
    let completedLessons = 0;
    let currentLessonId = null;
    let previousChapterPassed = true; // First chapter is always unlocked

    const structuredChapters = chapters.map((c, i) => {
      const cLessons = lessonsRes.rows.filter(l => l.chapter_id === c.id);
      totalLessons += cLessons.length;
      
      let allLessonsCompleted = true;
      const finalLessons = cLessons.map(l => {
        if (l.is_completed) completedLessons++;
        else allLessonsCompleted = false;
        
        if (!l.is_completed && !currentLessonId && previousChapterPassed) {
          currentLessonId = l.id; // First incomplete usable lesson
        }
        return {
          id: l.id,
          title: l.title,
          type: l.type,
          duration_minutes: l.duration_minutes,
          is_completed: l.is_completed,
          file_url: l.file_url,
          youtube_url: l.youtube_url,
          content_text: l.content_text
        };
      });

      const hasKc = kcMap[c.id] || false;
      const isPassed = passedMap[c.id] || false;
      const isUnlocked = previousChapterPassed;
      
      // For the next chapter to be unlocked, this chapter must be fully completed
      if (!allLessonsCompleted || (hasKc && !isPassed)) {
        previousChapterPassed = false;
      }

      return {
        id: c.id,
        title: c.title,
        order_number: c.order_number,
        is_unlocked: isUnlocked,
        knowledge_check_exists: hasKc,
        knowledge_check_passed: isPassed,
        all_lessons_completed: allLessonsCompleted,
        lessons: finalLessons
      };
    });

    const percentage = totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);

    res.json({
      total_lessons: totalLessons,
      completed_lessons: completedLessons,
      percentage,
      current_lesson_id: currentLessonId,
      chapters: structuredChapters
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error fetching course progress' });
  }
};

exports.getCourseStructure = async (req, res) => {
  // Uses getChapters logic for SME preview
  return exports.getChapters(req, res);
};

// ── KNOWLEDGE CHECK FUNCTIONS ──

exports.saveKnowledgeCheck = async (req, res) => {
  const { chapterId } = req.params;
  const { questions } = req.body; // [{ question_text, options, correct_answer, order_number }]
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Clear old
    await client.query(`DELETE FROM knowledge_checks WHERE chapter_id = $1`, [chapterId]);
    
    // Insert new
    for (const q of questions) {
      await client.query(
        `INSERT INTO knowledge_checks (chapter_id, question_text, options, correct_answer, order_number)
         VALUES ($1, $2, $3, $4, $5)`,
        [chapterId, q.question_text, JSON.stringify(q.options), q.correct_answer, q.order_number || 0]
      );
    }
    
    await client.query('COMMIT');
    res.json({ message: 'Knowledge check saved successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Error saving knowledge check' });
  } finally {
    client.release();
  }
};

exports.getKnowledgeCheck = async (req, res) => {
  const { chapterId } = req.params;
  try {
    const result = await pool.query(
      `SELECT * FROM knowledge_checks WHERE chapter_id = $1 ORDER BY order_number ASC`,
      [chapterId]
    );
    
    const isSme = req.user.role === 'sme' || req.user.role === 'trainer';
    const questions = result.rows.map(q => {
      if (!isSme) delete q.correct_answer;
      return q;
    });
    
    res.json(questions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error fetching knowledge check' });
  }
};

exports.submitKnowledgeCheck = async (req, res) => {
  const { chapterId } = req.params;
  const { answers } = req.body; // { questionId: 'A', ... }
  const userId = req.user.id;
  
  try {
    const questionsRes = await pool.query(`SELECT id, correct_answer FROM knowledge_checks WHERE chapter_id = $1`, [chapterId]);
    const questions = questionsRes.rows;
    
    if (!questions.length) return res.status(400).json({ message: 'No questions found for this chapter' });

    let score = 0;
    const total = questions.length;
    const correctAnswersMap = {};
    
    questions.forEach(q => {
      correctAnswersMap[q.id] = q.correct_answer;
      if (answers[q.id] === q.correct_answer) {
        score++;
      }
    });

    const percentage = Math.round((score / total) * 100);
    const isPassed = percentage >= 60;

    await pool.query(
      `INSERT INTO knowledge_check_attempts (user_id, chapter_id, score, total, is_passed, attempted_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [userId, chapterId, score, total, isPassed]
    );

    res.json({
      score,
      total,
      percentage,
      is_passed: isPassed,
      correct_answers: correctAnswersMap
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error submitting knowledge check' });
  }
};
