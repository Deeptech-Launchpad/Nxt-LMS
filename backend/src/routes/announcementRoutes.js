const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/announcementController');
const auth    = require('../middleware/auth');
const role    = require('../middleware/roleGuard');

router.post('/',    auth, role('hr'), ctrl.createAnnouncement);
router.get('/',     auth,             ctrl.getAnnouncements);
router.delete('/:id', auth, role('hr'), ctrl.deleteAnnouncement);

module.exports = router;
