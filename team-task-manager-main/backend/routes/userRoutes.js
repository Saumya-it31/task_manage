const express = require('express');
const router = express.Router();
const { searchUsers, getAllUsers } = require('../controllers/userController');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');

router.use(authenticate);

router.get('/search', searchUsers);
router.get('/', requireAdmin, getAllUsers);

module.exports = router;
