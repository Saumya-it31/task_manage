const { Project, ProjectMembers, User, Task } = require('../config/db');

// Create project (any logged-in user becomes admin of their project)
const createProject = async (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });

  try {
    const project = await Project.create({
      name,
      description: description || '',
      owner_id: req.user.id
    });

    // Auto-add creator as admin member of the project
    await ProjectMembers.create({
      project_id: project._id,
      user_id: req.user.id,
      role: 'admin'
    });

    res.status(201).json(project);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all projects for the logged-in user
const getMyProjects = async (req, res) => {
  try {
    const projects = await Project.aggregate([
      {
        $lookup: {
          from: 'projectmembers',
          localField: '_id',
          foreignField: 'project_id',
          as: 'project_members'
        }
      },
      {
        $match: {
          'project_members.user_id': req.user.id
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'owner_id',
          foreignField: '_id',
          as: 'owner'
        }
      },
      {
        $lookup: {
          from: 'tasks',
          localField: '_id',
          foreignField: 'project_id',
          as: 'tasks'
        }
      },
      {
        $addFields: {
          my_role: { $arrayElemAt: ['$project_members.role', 0] },
          owner_name: { $arrayElemAt: ['$owner.name', 0] },
          task_count: { $size: '$tasks' },
          member_count: { $size: '$project_members' }
        }
      },
      {
        $project: {
          project_members: 0,
          owner: 0,
          tasks: 0
        }
      },
      { $sort: { created_at: -1 } }
    ]);

    res.json(projects);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get single project with members
const getProject = async (req, res) => {
  const { id } = req.params;
  try {
    const memberCheck = await ProjectMembers.findOne({
      project_id: id,
      user_id: req.user.id
    });
    if (!memberCheck) {
      return res.status(403).json({ error: 'Not a member of this project' });
    }

    const project = await Project.findById(id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const members = await ProjectMembers.aggregate([
      {
        $match: { project_id: project._id }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      {
        $addFields: {
          id: { $arrayElemAt: ['$user._id', 0] },
          name: { $arrayElemAt: ['$user.name', 0] },
          email: { $arrayElemAt: ['$user.email', 0] }
        }
      },
      {
        $project: {
          user: 0,
          project_id: 0,
          user_id: 0,
          _id: 0
        }
      }
    ]);

    res.json({
      ...project.toObject(),
      members,
      my_role: memberCheck.role
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Add member to project (only project admins)
const addMember = async (req, res) => {
  const { id } = req.params;
  const { email, role } = req.body;

  try {
    // Check if requester is project admin
    const adminCheck = await ProjectMembers.findOne({
      project_id: id,
      user_id: req.user.id,
      role: 'admin'
    });
    if (!adminCheck) {
      return res.status(403).json({ error: 'Only project admins can add members' });
    }

    // Find user by email
    const targetUser = await User.findOne({ email });
    if (!targetUser) {
      return res.status(404).json({ error: 'User with that email not found' });
    }

    // Check if already a member
    const existing = await ProjectMembers.findOne({
      project_id: id,
      user_id: targetUser._id
    });
    if (existing) {
      return res.status(409).json({ error: 'User is already a member' });
    }

    await ProjectMembers.create({
      project_id: id,
      user_id: targetUser._id,
      role: role === 'admin' ? 'admin' : 'member'
    });

    res.json({
      message: 'Member added',
      user: { id: targetUser._id, name: targetUser.name, email: targetUser.email }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Remove member (project admin only)
const removeMember = async (req, res) => {
  const { id, userId } = req.params;
  try {
    const adminCheck = await ProjectMembers.findOne({
      project_id: id,
      user_id: req.user.id,
      role: 'admin'
    });
    if (!adminCheck) {
      return res.status(403).json({ error: 'Only project admins can remove members' });
    }

    await ProjectMembers.deleteOne({
      project_id: id,
      user_id: userId
    });
    res.json({ message: 'Member removed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Delete project (project admin only)
const deleteProject = async (req, res) => {
  const { id } = req.params;
  try {
    const adminCheck = await ProjectMembers.findOne({
      project_id: id,
      user_id: req.user.id,
      role: 'admin'
    });
    if (!adminCheck) {
      return res.status(403).json({ error: 'Only project admins can delete projects' });
    }

    await Project.findByIdAndDelete(id);
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { createProject, getMyProjects, getProject, addMember, removeMember, deleteProject };
