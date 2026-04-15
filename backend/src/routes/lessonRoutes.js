const express = require('express');
const router = express.Router();
const lessonController = require('../controllers/lessonController');
const authMiddleware = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');
const upload = require('../middleware/upload'); // Needed for lesson file uploads

// ── CHAPTER ROUTES ──
router.post('/courses/:courseId/chapters',       authMiddleware, roleGuard('sme'), lessonController.createChapter);
router.get('/courses/:courseId/chapters',        authMiddleware, lessonController.getChapters);
router.put('/chapters/:chapterId',               authMiddleware, roleGuard('sme'), lessonController.updateChapter);
router.delete('/chapters/:chapterId',            authMiddleware, roleGuard('sme'), lessonController.deleteChapter);
router.put('/courses/:courseId/chapters/reorder',authMiddleware, roleGuard('sme'), lessonController.reorderChapters);

// ── LESSON ROUTES ──
router.post('/chapters/:chapterId/lessons',      authMiddleware, roleGuard('sme'), upload.single('file'), lessonController.createLesson);
router.get('/lessons/:lessonId',                 authMiddleware, lessonController.getLesson);
router.put('/lessons/:lessonId',                 authMiddleware, roleGuard('sme'), lessonController.updateLesson);
router.delete('/lessons/:lessonId',              authMiddleware, roleGuard('sme'), lessonController.deleteLesson);
router.put('/chapters/:chapterId/lessons/reorder',authMiddleware, roleGuard('sme'), lessonController.reorderLessons);
router.put('/lessons/:lessonId/complete',        authMiddleware, roleGuard('user'), lessonController.completeLesson);

// ── COURSE PROGRESS & STRUCTURE ROUTES ──
router.get('/courses/:courseId/my-progress',     authMiddleware, roleGuard('user', 'sme', 'hr', 'trainer'), lessonController.getCourseProgress);
router.get('/courses/:courseId/structure',       authMiddleware, lessonController.getCourseStructure);

// ── KNOWLEDGE CHECK ROUTES ──
router.post('/chapters/:chapterId/knowledge-check',       authMiddleware, roleGuard('sme'), lessonController.saveKnowledgeCheck);
router.get('/chapters/:chapterId/knowledge-check',        authMiddleware, lessonController.getKnowledgeCheck);
router.post('/chapters/:chapterId/knowledge-check/submit',authMiddleware, roleGuard('user'), lessonController.submitKnowledgeCheck);

module.exports = router;
