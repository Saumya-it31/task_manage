const express = require('express');
const router = express.Router();
const {
  createProject, getMyProjects, getProject,
  addMember, removeMember, deleteProject
} = require('../controllers/projectController');
const { authenticate } = require('../middleware/authMiddleware');

router.use(authenticate);

router.get('/', getMyProjects);
router.post('/', createProject);
router.get('/:id', getProject);
router.delete('/:id', deleteProject);
router.post('/:id/members', addMember);
router.delete('/:id/members/:userId', removeMember);

module.exports = router;
