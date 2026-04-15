const express = require('express');
const router  = express.Router();
const batchController = require('../controllers/batchController');
const authMiddleware  = require('../middleware/auth');
const roleGuard       = require('../middleware/roleGuard');

router.post('/',                  authMiddleware, roleGuard('sme'), batchController.createBatch);
router.get('/',                   authMiddleware, batchController.getBatches);
router.get('/:batchId',           authMiddleware, batchController.getBatchDetail);
router.put('/:batchId',           authMiddleware, roleGuard('sme'), batchController.updateBatch);
router.post('/:batchId/courses',  authMiddleware, roleGuard('sme'), batchController.mapCoursesToBatch);
router.post('/:batchId/enroll',   authMiddleware, roleGuard('sme'), batchController.triggerAutoEnrollment);
router.delete('/:batchId',         authMiddleware, roleGuard('sme'), batchController.deleteBatch);

module.exports = router;
