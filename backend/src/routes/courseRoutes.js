const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const authMiddleware = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');
const upload = require('../middleware/upload');

router.post('/', authMiddleware, roleGuard('sme'), upload.single('courseFile'), courseController.uploadCourse);
router.get('/', authMiddleware, courseController.getCourses);

// Support queue routes
router.post('/assign-extra', authMiddleware, roleGuard('hr'), courseController.assignExtraCourse);
router.get('/assign-extra', authMiddleware, roleGuard('hr'), courseController.getSupportQueue);
router.put('/assign-extra/:id/resolve', authMiddleware, roleGuard('hr'), courseController.resolveSupportCourse);

router.get('/:id', authMiddleware, courseController.getCourseById);
router.delete('/:id', authMiddleware, roleGuard('sme'), courseController.deleteCourse);

module.exports = router;
