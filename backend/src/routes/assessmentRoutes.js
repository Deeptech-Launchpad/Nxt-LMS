const express = require('express');
const router = express.Router();
const assessmentController = require('../controllers/assessmentController');
const authMiddleware = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');

// ── Specific routes MUST come before /:courseId wildcard ──────────────────────
router.post('/submit', authMiddleware, assessmentController.submitAssessment);

// Trainer routes
router.get('/trainer/pending', authMiddleware, roleGuard('trainer'), assessmentController.getTrainerPending);
router.post('/submissions/:submissionId/trainer-claim', authMiddleware, roleGuard('trainer'), assessmentController.trainerClaimSubmission);
router.post('/submissions/:submissionId/trainer-unclaim', authMiddleware, roleGuard('trainer'), assessmentController.trainerUnclaimSubmission);
router.put('/validate/:submissionId', authMiddleware, roleGuard('trainer', 'sme'), assessmentController.validateSubmission);

// SME routes
router.get('/sme/queue', authMiddleware, roleGuard('sme'), assessmentController.getSmeQueue);
router.get('/sme/stats', authMiddleware, roleGuard('sme'), assessmentController.getSmeStats);
router.post('/submissions/:submissionId/claim', authMiddleware, roleGuard('sme'), assessmentController.claimSubmission);
router.post('/submissions/:submissionId/unclaim', authMiddleware, roleGuard('sme'), assessmentController.unclaimSubmission);

// Shared route for both trainer and SME to view a submission detail
router.get('/submission/:submissionId', authMiddleware, roleGuard('trainer', 'sme'), assessmentController.getSubmission);

router.get('/my-attempts/:assessmentId', authMiddleware, assessmentController.getUserAttempts);

// ── Wildcard route LAST ───────────────────────────────────────────────────────
router.post('/course/:courseId', authMiddleware, roleGuard('sme'), assessmentController.createAssessment);
router.get('/:courseId', authMiddleware, assessmentController.getAssessment);

module.exports = router;

