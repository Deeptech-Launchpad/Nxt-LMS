const express = require('express');
const router  = express.Router();
const userController  = require('../controllers/userController');
const authMiddleware  = require('../middleware/auth');
const roleGuard       = require('../middleware/roleGuard');

router.get('/',                 authMiddleware, roleGuard('hr', 'sme'), userController.getUsers);
router.post('/',                authMiddleware, roleGuard('hr'), userController.createUser);
router.put('/:userId',         authMiddleware, roleGuard('hr'), userController.updateUser);
router.delete('/:userId',       authMiddleware, roleGuard('hr'), userController.deleteUser);
router.get('/hr-dashboard',     authMiddleware, roleGuard('hr'), userController.getHRDashboardStats);
router.get('/recent-activity',  authMiddleware, roleGuard('hr'), userController.getRecentActivity);
router.get('/reports',          authMiddleware, roleGuard('hr'), userController.getReports);
router.get('/course-reports',   authMiddleware, roleGuard('hr'), userController.getCourseReports);
router.get('/progress/:userId?', authMiddleware, userController.getUserProgress);

// User profile (any authenticated user)
router.get('/profile',          authMiddleware, userController.getProfile);
router.put('/profile',          authMiddleware, userController.updateProfile);
router.put('/change-password',  authMiddleware, userController.changePassword);

module.exports = router;
