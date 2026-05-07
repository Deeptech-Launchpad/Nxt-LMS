const pool = require('../config/db');
const { sendMail, templates } = require('../services/emailService');
const { generateCertificate } = require('../services/certificateService');

// ── Subject-balanced random selection ────────────────────────────────────────
const shuffle = (array) => {
  const a = [...array];
  let i = a.length;
  while (i !== 0) {
    const j = Math.floor(Math.random() * i--);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * Picks `count` questions from `pool` with equal distribution across subjects.
 * If a subject has fewer questions than its share, we take all of them and
 * redistribute the remainder to other subjects that have extras.
 */
const selectBalanced = (pool, count) => {
  if (!count || count >= pool.length) return shuffle(pool);

  // Group by subject (null/empty → 'General')
  const groups = {};
  pool.forEach(q => {
    const subj = (q.subject && q.subject.trim()) || 'General';
    if (!groups[subj]) groups[subj] = [];
    groups[subj].push(q);
  });

  const subjects = Object.keys(groups);

  // Single subject — simple shuffle + slice
  if (subjects.length === 1) return shuffle(pool).slice(0, count);

  const base = Math.floor(count / subjects.length);
  let remainder = count % subjects.length;
  const result = [];
  let leftover = 0; // questions we couldn't take from a subject (pool too small)

  // First pass — take base (+ 1 if has remainder) from each subject
  const quotas = subjects.map((subj, idx) => {
    const quota = base + (idx < remainder ? 1 : 0);
    return { subj, quota };
  });

  quotas.forEach(({ subj, quota }) => {
    const available = shuffle(groups[subj]);
    const take = Math.min(quota, available.length);
    result.push(...available.slice(0, take));
    leftover += quota - take; // under-served quota
  });

  // Second pass — fill leftover from subjects that had extras
  if (leftover > 0) {
    quotas.forEach(({ subj, quota }) => {
      if (leftover <= 0) return;
      const extra = shuffle(groups[subj]).slice(quota); // questions beyond quota
      const take = Math.min(leftover, extra.length);
      result.push(...extra.slice(0, take));
      leftover -= take;
    });
  }

  return shuffle(result); // final shuffle to mix subjects
};

exports.getAssessment = async (req, res) => {
  const { courseId } = req.params;

  try {
    const assessment = await pool.query(
      'SELECT id, title, duration_minutes, passing_score, max_attempts, mcq_count, desc_2m_count, desc_5m_count, rule_counts FROM assessments WHERE course_id = $1',
      [courseId]
    );

    if (assessment.rows.length === 0) {
      return res.json(null);
    }

    const questions = await pool.query(
      'SELECT id, question_text, options, marks, order_number, type, subject FROM questions WHERE assessment_id = $1 ORDER BY order_number',
      [assessment.rows[0].id]
    );

    const assessmentData = assessment.rows[0];
    let questionsData = questions.rows;

    if (req.user && req.user.role === 'user') {
      let finalQuestions = [];
      const rules = assessmentData.rule_counts || {};

      if (Object.keys(rules).length > 0) {
        // Group questions by type and marks dynamically
        const grouped = {};
        questionsData.forEach(q => {
          const key = `${q.type}-${parseFloat(q.marks)}`;
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(q);
        });

        // Loop through each group and apply limits from rules
        // Skip groups not defined in rules (avoids returning unexpected extra questions)
        Object.keys(grouped).forEach(key => {
          if (!Object.prototype.hasOwnProperty.call(rules, key)) return; // skip unknown groups
          const limit = rules[key]; // null = "All", number = limit
          const selected = selectBalanced(grouped[key], limit);
          finalQuestions.push(...selected);
        });

        questionsData = finalQuestions;
      } else {
        // Fallback for older courses without dynamic rules
        const mcqs   = questionsData.filter(q => q.type === 'mcq');
        const desc2m = questionsData.filter(q => q.type === 'descriptive' && q.marks === 2);
        const desc5m = questionsData.filter(q => q.type === 'descriptive' && q.marks === 5);

        const finalMcqs   = selectBalanced(mcqs,   assessmentData.mcq_count);
        const finalDesc2m = selectBalanced(desc2m, assessmentData.desc_2m_count);
        const finalDesc5m = selectBalanced(desc5m, assessmentData.desc_5m_count);

        questionsData = [...finalMcqs, ...finalDesc2m, ...finalDesc5m];
      }

      // Reassign order_number sequentially for the UI
      questionsData.forEach((q, i) => q.order_number = i + 1);
    }

    res.json({
      ...assessmentData,
      questions: questionsData
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching assessment' });
  }
};

// Returns all previous attempts by the logged-in user for a given assessmentId
exports.getUserAttempts = async (req, res) => {
  const { assessmentId } = req.params;
  const userId = req.user.id;
  try {
    const result = await pool.query(
      `SELECT id, score, mcq_score, obtained_marks, total_marks, attempt_number, status, submitted_at, time_taken_seconds, answered_count, not_attended_count
       FROM submissions
       WHERE user_id = $1 AND assessment_id = $2
       ORDER BY attempt_number ASC`,
      [userId, assessmentId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching attempts' });
  }
};

exports.createAssessment = async (req, res) => {

  const { courseId } = req.params;
  const { title = 'Course Assessment', duration_minutes = 45, passing_score = 80, max_attempts = 3, questions, mcq_count = null, desc_2m_count = null, desc_5m_count = null, rule_counts = {} } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Check if assessment exists for this course
    const existing = await client.query('SELECT id FROM assessments WHERE course_id = $1', [courseId]);
    let assessmentId;

    if (existing.rows.length > 0) {
      assessmentId = existing.rows[0].id;
      // Update existing assessment
      await client.query(
        'UPDATE assessments SET title=$1, duration_minutes=$2, passing_score=$3, max_attempts=$4, mcq_count=$5, desc_2m_count=$6, desc_5m_count=$7, rule_counts=$8 WHERE id=$9',
        [title, duration_minutes, passing_score, max_attempts, mcq_count, desc_2m_count, desc_5m_count, JSON.stringify(rule_counts), assessmentId]
      );
      // Delete old questions
      await client.query('DELETE FROM questions WHERE assessment_id = $1', [assessmentId]);
    } else {
      // Create new assessment
      const newAsses = await client.query(
        'INSERT INTO assessments (course_id, title, duration_minutes, passing_score, max_attempts, mcq_count, desc_2m_count, desc_5m_count, rule_counts) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id',
        [courseId, title, duration_minutes, passing_score, max_attempts, mcq_count, desc_2m_count, desc_5m_count, JSON.stringify(rule_counts)]
      );
      assessmentId = newAsses.rows[0].id;
    }

    // 2. Insert new questions
    for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        await client.query(
          'INSERT INTO questions (assessment_id, question_text, options, correct_answer, marks, order_number, type, subject) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
          [assessmentId, q.question_text, JSON.stringify(q.options), q.correct_answer, q.marks || 0, i + 1, q.type || 'mcq', q.subject || null]
        );
    }

    await client.query('COMMIT');
    res.json({ message: 'Assessment saved successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error saving assessment' });
  } finally {
    client.release();
  }
};

  exports.submitAssessment = async (req, res) => {
  const { assessmentId, answers, time_taken_seconds, question_ids } = req.body; // answers: { questionId: "A", ... }, question_ids: [1, 2, 3]
  const userId = req.user.id;

  try {
    // Check attempts
    const attempts = await pool.query(
      'SELECT COUNT(*) FROM submissions WHERE user_id = $1 AND assessment_id = $2',
      [userId, assessmentId]
    );

    const assessment = await pool.query(
      'SELECT * FROM assessments WHERE id = $1',
      [assessmentId]
    );

    if (attempts.rows[0].count >= assessment.rows[0].max_attempts) {
      return res.status(403).json({ message: 'Maximum attempts reached' });
    }

    // Calculate MCQ-only score and total possible marks for the SUBSET of questions
    let mcqObtainedMarks = 0;
    let totalPossibleMarks = 0;

    let questionsQuery = 'SELECT id, correct_answer, marks, type FROM questions WHERE assessment_id = $1';
    let queryParams = [assessmentId];

    if (question_ids && question_ids.length > 0) {
      questionsQuery += ' AND id = ANY($2::int[])';
      queryParams.push(question_ids);
    }

    // Ensure missing answers are recorded as empty so we preserve the exact subset
    if (question_ids && question_ids.length > 0) {
      question_ids.forEach(id => {
        if (!answers[id]) answers[id] = "";
      });
    }

    const questions = await pool.query(questionsQuery, queryParams);

    let answeredCount = 0;
    questions.rows.forEach(q => {
      const qMarks = parseFloat(q.marks) || 0;
      totalPossibleMarks += qMarks;
      const isAnswered = answers && answers[q.id] && answers[q.id].trim() !== "";
      if (isAnswered) answeredCount++;

      if (q.type === 'mcq') {
        if (answers && answers[q.id] === q.correct_answer) {
          mcqObtainedMarks += qMarks;
        }
      }
    });

    const notAttendedCount = questions.rows.length - answeredCount;
    const mcqScorePercentage = totalPossibleMarks > 0 ? (mcqObtainedMarks / totalPossibleMarks) * 100 : 0;
    const attemptNumber = parseInt(attempts.rows[0].count) + 1;
    const timeTakenVal = (time_taken_seconds !== undefined && time_taken_seconds !== null) ? parseInt(time_taken_seconds) : null;

    // Create submission with mcq_score, total_marks, obtained_marks, time_taken_seconds, answered_count, not_attended_count
    const submissionResult = await pool.query(
      `INSERT INTO submissions (user_id, assessment_id, score, mcq_score, total_marks, obtained_marks, attempt_number, answers, status, time_taken_seconds, answered_count, not_attended_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9, $10, $11) RETURNING id`,
      [userId, assessmentId, mcqScorePercentage, mcqScorePercentage, totalPossibleMarks, mcqObtainedMarks, attemptNumber, JSON.stringify(answers), timeTakenVal, answeredCount, notAttendedCount]
    );

    // Initial response. Final status comes after Trainer validation per requirements.
    res.json({
      id: submissionResult.rows[0].id,
      score: mcqScorePercentage,
      mcq_score: mcqScorePercentage,
      total_marks: totalPossibleMarks,
      obtained_marks: mcqObtainedMarks,
      attempt_number: attemptNumber,
      time_taken_seconds: timeTakenVal,
      answered_count: answeredCount,
      not_attended_count: notAttendedCount,
      status: 'pending'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error submitting assessment' });
  }
};

exports.getTrainerPending = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT s.*, u.name as user_name, u.department, a.title as assessment_title, c.title as course_title, b.name as batch_name,
             sme_user.name as sme_claimant_name, trainer_user.name as trainer_claimant_name
      FROM submissions s
      JOIN users u ON s.user_id = u.id
      JOIN assessments a ON s.assessment_id = a.id
      JOIN courses c ON a.course_id = c.id
      LEFT JOIN users sme_user ON sme_user.id = s.claimed_by_sme_id
      LEFT JOIN users trainer_user ON trainer_user.id = s.claimed_by_trainer_id
      LEFT JOIN LATERAL (
        SELECT e.batch_id, b.name
        FROM enrollments e
        JOIN batch_courses bc ON bc.batch_id = e.batch_id AND bc.course_id = c.id
        JOIN batches b ON b.id = e.batch_id
        WHERE e.user_id = s.user_id
        LIMIT 1
      ) b ON true
      ORDER BY s.submitted_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching pending submissions' });
  }
};

exports.getSubmission = async (req, res) => {
  const { submissionId } = req.params;
  try {
    const submissionData = await pool.query(`
      SELECT s.*, 
             u.name as user_name, u.email as user_email, u.department, 
             a.title as assessment_title, a.passing_score, a.duration_minutes,
             b.name as batch_name
      FROM submissions s
      JOIN users u ON s.user_id = u.id
      JOIN assessments a ON s.assessment_id = a.id
      LEFT JOIN courses c ON a.course_id = c.id
      LEFT JOIN batch_courses bc ON c.id = bc.course_id
      LEFT JOIN enrollments e ON bc.batch_id = e.batch_id AND e.user_id = s.user_id
      LEFT JOIN batches b ON e.batch_id = b.id
      WHERE s.id = $1
      ORDER BY e.enrolled_at DESC
      LIMIT 1
    `, [submissionId]);

    if (!submissionData.rows.length) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    const sub = submissionData.rows[0];

    // Parse answered question IDs from the submission's answers JSON
    let parsedAnswers = {};
    if (typeof sub.answers === 'string') {
      try { parsedAnswers = JSON.parse(sub.answers); } catch(e) {}
    } else if (sub.answers && typeof sub.answers === 'object') {
      parsedAnswers = sub.answers;
    }
    const answeredIds = Object.keys(parsedAnswers).map(Number).filter(n => !isNaN(n));

    // Only fetch questions the user was actually shown (their random subset)
    // Fall back to all questions if no answered IDs recorded (older submissions)
    let questionsQuery = `
      SELECT id, question_text, options, correct_answer, marks, type, subject
      FROM questions
      WHERE assessment_id = $1
    `;
    let queryParams = [sub.assessment_id];

    if (answeredIds.length > 0) {
      questionsQuery += ' AND id = ANY($2::int[])';
      queryParams.push(answeredIds);
    }

    questionsQuery += ' ORDER BY order_number';

    const questionsData = await pool.query(questionsQuery, queryParams);

    sub.questions = questionsData.rows;

    res.json(sub);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching submission' });
  }
};


// ── SME Queue ─────────────────────────────────────────────────────────────────
exports.getSmeQueue = async (req, res) => {
  try {
    // Auto-expire claims older than 24 hours before returning data
    await pool.query(`
      UPDATE submissions
      SET sme_claimed_at = NULL, claimed_by_sme_id = NULL
      WHERE sme_claimed_at IS NOT NULL
        AND sme_claimed_at < NOW() - INTERVAL '24 hours';
        
      UPDATE submissions
      SET trainer_claimed_at = NULL, claimed_by_trainer_id = NULL
      WHERE trainer_claimed_at IS NOT NULL
        AND trainer_claimed_at < NOW() - INTERVAL '24 hours';
    `);

    const result = await pool.query(`
      SELECT 
        s.id, s.user_id, s.assessment_id, s.score, s.status, s.submitted_at, s.answers, 
        s.obtained_marks, s.total_marks, s.mcq_score, s.claimed_by_sme_id, 
        s.claimed_by_trainer_id, s.sme_claimed_at, s.trainer_claimed_at,
        u.name as user_name, u.department, 
        a.title as assessment_title,
        c.title as course_title, 
        batch_data.name as batch_name,
        sme_user.name as sme_claimant_name, 
        trainer_user.name as trainer_claimant_name,
        v.validated_at
      FROM submissions s
      JOIN users u ON s.user_id = u.id
      JOIN assessments a ON s.assessment_id = a.id
      JOIN courses c ON a.course_id = c.id
      LEFT JOIN users sme_user ON sme_user.id = s.claimed_by_sme_id
      LEFT JOIN users trainer_user ON trainer_user.id = s.claimed_by_trainer_id
      LEFT JOIN LATERAL (
        SELECT created_at as validated_at FROM validation
        WHERE submission_id = s.id
        ORDER BY created_at DESC
        LIMIT 1
      ) v ON true
      LEFT JOIN LATERAL (
        SELECT b.name
        FROM enrollments e
        JOIN batches b ON b.id = e.batch_id
        JOIN batch_courses bc ON bc.batch_id = b.id
        WHERE e.user_id = s.user_id AND bc.course_id = c.id
        LIMIT 1
      ) batch_data ON true
      ORDER BY s.submitted_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching SME queue' });
  }
};

// ── SME Stats — pending count for Dashboard ───────────────────────────────────
exports.getSmeStats = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(*) as pending_count FROM submissions WHERE status = 'pending'`
    );
    res.json({ pending_count: parseInt(result.rows[0].pending_count, 10) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching SME stats' });
  }
};

// ── SME Claim Submission ──────────────────────────────────────────────────────
exports.claimSubmission = async (req, res) => {
  const { submissionId } = req.params;
  const smeId = req.user.id;
  try {
    // Check if already claimed
    const check = await pool.query('SELECT sme_claimed_at, claimed_by_sme_id FROM submissions WHERE id = $1', [submissionId]);
    if (!check.rows.length) return res.status(404).json({ message: 'Submission not found' });

    const row = check.rows[0];
    // If already claimed by another SME and not yet expired, refuse
    if (row.sme_claimed_at && row.claimed_by_sme_id !== smeId) {
      const claimedHoursAgo = (Date.now() - new Date(row.sme_claimed_at).getTime()) / 3600000;
      if (claimedHoursAgo < 24) {
        return res.status(409).json({ message: 'This submission is already claimed by another SME.' });
      }
    }

    await pool.query(
      'UPDATE submissions SET sme_claimed_at = NOW(), claimed_by_sme_id = $1 WHERE id = $2',
      [smeId, submissionId]
    );
    res.json({ message: 'Submission claimed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error claiming submission' });
  }
};

// ── SME Unclaim Submission ────────────────────────────────────────────────────
exports.unclaimSubmission = async (req, res) => {
  const { submissionId } = req.params;
  const smeId = req.user.id;
  try {
    await pool.query(
      'UPDATE submissions SET sme_claimed_at = NULL, claimed_by_sme_id = NULL WHERE id = $1 AND claimed_by_sme_id = $2',
      [submissionId, smeId]
    );
    res.json({ message: 'Claim released' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error releasing claim' });
  }
};

// ── Trainer Claim Submission ───────────────────────────────────────────────────
exports.trainerClaimSubmission = async (req, res) => {
  const { submissionId } = req.params;
  const trainerId = req.user.id;
  try {
    const check = await pool.query('SELECT trainer_claimed_at, claimed_by_trainer_id, sme_claimed_at FROM submissions WHERE id = $1', [submissionId]);
    if (!check.rows.length) return res.status(404).json({ message: 'Submission not found' });

    const row = check.rows[0];
    
    // Check if claimed by SME
    if (row.sme_claimed_at) {
      const smeClaimedHoursAgo = (Date.now() - new Date(row.sme_claimed_at).getTime()) / 3600000;
      if (smeClaimedHoursAgo < 24) {
        return res.status(409).json({ message: 'This submission is already claimed by an SME.' });
      }
    }

    if (row.trainer_claimed_at && row.claimed_by_trainer_id !== trainerId) {
      const claimedHoursAgo = (Date.now() - new Date(row.trainer_claimed_at).getTime()) / 3600000;
      if (claimedHoursAgo < 24) {
        return res.status(409).json({ message: 'This submission is already claimed by another Trainer.' });
      }
    }

    await pool.query(
      'UPDATE submissions SET trainer_claimed_at = NOW(), claimed_by_trainer_id = $1 WHERE id = $2',
      [trainerId, submissionId]
    );
    res.json({ message: 'Submission claimed successfully by Trainer' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error claiming submission' });
  }
};

// ── Trainer Unclaim Submission ─────────────────────────────────────────────────
exports.trainerUnclaimSubmission = async (req, res) => {
  const { submissionId } = req.params;
  const trainerId = req.user.id;
  try {
    await pool.query(
      'UPDATE submissions SET trainer_claimed_at = NULL, claimed_by_trainer_id = NULL WHERE id = $1 AND claimed_by_trainer_id = $2',
      [submissionId, trainerId]
    );
    res.json({ message: 'Trainer claim released' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error releasing Trainer claim' });
  }
};

exports.validateSubmission = async (req, res) => {
  const { submissionId } = req.params;
  const { status, feedback, descriptive_scores } = req.body;
  const trainerId = req.user.id;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const submissionContent = await client.query(
      'SELECT user_id, assessment_id, score, answers, sme_claimed_at, claimed_by_sme_id, trainer_claimed_at, claimed_by_trainer_id FROM submissions WHERE id = $1',
      [submissionId]
    );
    if (submissionContent.rows.length === 0) throw new Error('Submission not found');
    const { user_id: userId, assessment_id: assessmentId, answers, sme_claimed_at, claimed_by_sme_id, trainer_claimed_at, claimed_by_trainer_id } = submissionContent.rows[0];

    const reviewerRole = req.user.role;
    const reviewerId   = req.user.id;

    const smeClaimActive     = sme_claimed_at     && ((Date.now() - new Date(sme_claimed_at).getTime())     / 3600000) < 24;
    const trainerClaimActive = trainer_claimed_at && ((Date.now() - new Date(trainer_claimed_at).getTime()) / 3600000) < 24;

    if (smeClaimActive) {
      if (reviewerRole === 'trainer') {
        await client.query('ROLLBACK'); client.release();
        return res.status(403).json({ message: 'This submission is currently under SME review.' });
      }
      if (reviewerRole === 'sme' && claimed_by_sme_id !== reviewerId) {
        await client.query('ROLLBACK'); client.release();
        return res.status(403).json({ message: 'This submission was claimed by a different SME.' });
      }
    }

    if (trainerClaimActive) {
      if (reviewerRole === 'sme') {
        await client.query('ROLLBACK'); client.release();
        return res.status(403).json({ message: 'This submission is currently under Trainer review.' });
      }
      if (reviewerRole === 'trainer' && claimed_by_trainer_id !== reviewerId) {
        await client.query('ROLLBACK'); client.release();
        return res.status(403).json({ message: 'This submission was claimed by a different Trainer.' });
      }
    }

    let parsedAnswers = {};
    if (typeof answers === 'string') {
      try { parsedAnswers = JSON.parse(answers); } catch (e) { parsedAnswers = {}; }
    } else if (typeof answers === 'object' && answers !== null) {
      parsedAnswers = answers;
    }

    const assignedQuestionIds = Object.keys(parsedAnswers).map(Number).filter(n => !isNaN(n));

    let questionsQuery = 'SELECT id, type, marks, correct_answer FROM questions WHERE assessment_id = $1';
    let queryParams = [assessmentId];

    if (assignedQuestionIds.length > 0) {
      questionsQuery += ' AND id = ANY($2::int[])';
      queryParams.push(assignedQuestionIds);
    }

    const questionsData = await client.query(questionsQuery, queryParams);

    let totalMarks = 0;
    let finalObtainedMarks = 0;

    questionsData.rows.forEach(q => {
      const qMarks = parseFloat(q.marks) || 0;
      totalMarks += qMarks;
      if (q.type === 'mcq') {
        if (parsedAnswers[q.id] === q.correct_answer) finalObtainedMarks += qMarks;
      } else if (q.type === 'descriptive') {
        if (descriptive_scores && descriptive_scores[q.id] !== undefined) {
          finalObtainedMarks += parseFloat(descriptive_scores[q.id]);
        }
      }
    });

    const finalScorePercentage = totalMarks > 0 ? (finalObtainedMarks / totalMarks) * 100 : 0;

    // Persist the final status and score
    const updatedSub = await client.query(
      'UPDATE submissions SET status = $1, score = $2, obtained_marks = $3 WHERE id = $4 RETURNING *',
      [status, finalScorePercentage, finalObtainedMarks, submissionId]
    );
    const score = updatedSub.rows[0].score;

    // Log the validation action
    await client.query(
      'INSERT INTO validation (submission_id, trainer_id, status, feedback) VALUES ($1, $2, $3, $4)',
      [submissionId, trainerId, status, feedback]
    );

    // ── FIX: If status is 'rejected', stop here — do NOT send any email ──────
    // A rejection is an administrative action telling the employee to retake the
    // assessment. Sending a 0% failure email at this point would be misleading
    // because no descriptive scores were entered during the reject flow.
    if (status === 'rejected') {
      await client.query('COMMIT');
      return res.json({ message: 'Submission rejected successfully' });
    }

    // Get course / batch info for approved submissions
    const courseInfo = await client.query(`
      SELECT c.id as course_id, c.title as course_title, a.passing_score, b.id as batch_id, b.name as batch_name
      FROM assessments a
      JOIN courses c ON a.course_id = c.id
      LEFT JOIN batch_courses bc ON c.id = bc.course_id
      LEFT JOIN enrollments e ON bc.batch_id = e.batch_id AND e.user_id = $1
      LEFT JOIN batches b ON e.batch_id = b.id
      WHERE a.id = $2
    `, [userId, assessmentId]);

    const { course_id, course_title, passing_score, batch_id, batch_name } = courseInfo.rows[0] || {};

    // Note: batch_id may be null for standalone courses — that is handled gracefully below.

    const userResult = await client.query('SELECT name, email FROM users WHERE id = $1', [userId]);
    const user = userResult.rows[0];

    if (score >= (passing_score || 80)) {
      // Only update progress / unlock next course if batch context exists
      if (batch_id && course_id) {
        await client.query(
          "UPDATE progress SET status = 'completed', completed_at = NOW() WHERE user_id = $1 AND course_id = $2 AND batch_id = $3",
          [userId, course_id, batch_id]
        );

        const nextCourse = await client.query(`
          SELECT course_id FROM batch_courses
          WHERE batch_id = $1 AND order_number > (
            SELECT order_number FROM batch_courses WHERE batch_id = $1 AND course_id = $2
          )
          ORDER BY order_number ASC LIMIT 1
        `, [batch_id, course_id]);

        if (nextCourse.rows.length === 0) {
          // All courses completed — generate certificate
          const cert = await generateCertificate({
            userName: user.name,
            batchName: batch_name || 'LMS Training',
            completionDate: new Date()
          });

          await client.query(
            "INSERT INTO certificates (user_id, batch_id, certificate_uuid, file_url) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING",
            [userId, batch_id, cert.certUuid, cert.fileName]
          );

          await client.query(
            "UPDATE enrollments SET status = 'completed', completed_at = NOW() WHERE user_id = $1 AND batch_id = $2",
            [userId, batch_id]
          );

          await sendMail({
            to: user.email,
            ...templates.certificate(user.name, batch_name || 'LMS Training', `${process.env.FRONTEND_URL}/api/certificates/download/${cert.certUuid}`)
          });
        }
      }

      await sendMail({ to: user.email, ...templates.result_pass(user.name, course_title, score) });
    } else {
      // Approved but score is below passing — notify HR and employee
      const hrResult = await client.query("SELECT email FROM users WHERE role = 'hr'");
      for (const row of hrResult.rows) {
        if (row.email) {
          await sendMail({ to: row.email, ...templates.hr_alert(user.name, course_title, score, row.email) });
        }
      }
      await sendMail({ to: user.email, ...templates.result_fail(user.name, course_title, score) });
    }

    await client.query('COMMIT');
    res.json({ message: 'Submission validated successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error validating submission' });
  } finally {
    client.release();
  }
};

