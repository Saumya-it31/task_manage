const express = require('express');
const router = express.Router();
const {
  getProjectTasks, createTask, updateTask,
  deleteTask, getMyTasks, getDashboardStats
} = require('../controllers/taskController');
const { authenticate } = require('../middleware/authMiddleware');

router.use(authenticate);

router.get('/my', getMyTasks);
router.get('/stats', getDashboardStats);
router.get('/project/:projectId', getProjectTasks);
router.post('/project/:projectId', createTask);
router.put('/:taskId', updateTask);
router.delete('/:taskId', deleteTask);

module.exports = router;
