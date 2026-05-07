const { Task, ProjectMembers } = require('../config/db');

// Helper: check if user is member of a project
const isMember = async (projectId, userId) => {
  return await ProjectMembers.findOne({
    project_id: projectId,
    user_id: userId
  });
};

// Get all tasks for a project
const getProjectTasks = async (req, res) => {
  const { projectId } = req.params;
  try {
    const membership = await isMember(projectId, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member' });

    const tasks = await Task.aggregate([
      { $match: { project_id: projectId } },
      {
        $lookup: {
          from: 'users',
          localField: 'assigned_to',
          foreignField: '_id',
          as: 'assigned_user'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'created_by',
          foreignField: '_id',
          as: 'creator'
        }
      },
      {
        $addFields: {
          assigned_to_name: { $arrayElemAt: ['$assigned_user.name', 0] },
          assigned_to_email: { $arrayElemAt: ['$assigned_user.email', 0] },
          created_by_name: { $arrayElemAt: ['$creator.name', 0] }
        }
      },
      {
        $project: {
          assigned_user: 0,
          creator: 0
        }
      },
      { $sort: { created_at: -1 } }
    ]);

    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create task (project members can create)
const createTask = async (req, res) => {
  const { projectId } = req.params;
  const { title, description, status, priority, due_date, assigned_to } = req.body;

  if (!title) return res.status(400).json({ error: 'Task title is required' });

  try {
    const membership = await isMember(projectId, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member' });

    // Validate assigned_to user is a member of the project
    if (assigned_to) {
      const assigneeMember = await isMember(projectId, assigned_to);
      if (!assigneeMember) return res.status(400).json({ error: 'Assigned user is not a project member' });
    }

    const task = await Task.create({
      title,
      description: description || '',
      status: status || 'todo',
      priority: priority || 'medium',
      due_date: due_date || null,
      project_id: projectId,
      assigned_to: assigned_to || null,
      created_by: req.user.id
    });

    res.status(201).json(task);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update task
const updateTask = async (req, res) => {
  const { taskId } = req.params;
  const { title, description, status, priority, due_date, assigned_to } = req.body;

  try {
    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const membership = await isMember(task.project_id, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member' });

    // Members can only update status of tasks assigned to them or created by them
    // Project admins can update everything
    if (membership.role === 'member' && task.created_by.toString() !== req.user.id && task.assigned_to?.toString() !== req.user.id) {
      return res.status(403).json({ error: 'You can only update tasks you created or are assigned to' });
    }

    // Update only provided fields
    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (status !== undefined) task.status = status;
    if (priority !== undefined) task.priority = priority;
    if (due_date !== undefined) task.due_date = due_date;
    if (assigned_to !== undefined) task.assigned_to = assigned_to;

    await task.save();
    res.json(task);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Delete task (project admin or task creator)
const deleteTask = async (req, res) => {
  const { taskId } = req.params;
  try {
    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const membership = await isMember(task.project_id, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member' });

    if (membership.role !== 'admin' && task.created_by.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Only admins or task creators can delete tasks' });
    }

    await Task.findByIdAndDelete(taskId);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Dashboard: all tasks assigned to user across all projects
const getMyTasks = async (req, res) => {
  try {
    const tasks = await Task.aggregate([
      { $match: { assigned_to: req.user.id } },
      {
        $lookup: {
          from: 'projects',
          localField: 'project_id',
          foreignField: '_id',
          as: 'project'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'assigned_to',
          foreignField: '_id',
          as: 'assigned_user'
        }
      },
      {
        $addFields: {
          project_name: { $arrayElemAt: ['$project.name', 0] },
          assigned_to_name: { $arrayElemAt: ['$assigned_user.name', 0] }
        }
      },
      {
        $project: {
          project: 0,
          assigned_user: 0
        }
      },
      {
        $sort: {
          'status': 1,
          'due_date': 1
        }
      }
    ]);

    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Dashboard stats
const getDashboardStats = async (req, res) => {
  try {
    const stats = await Task.aggregate([
      {
        $lookup: {
          from: 'projectmembers',
          let: { projectId: '$project_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$project_id', '$$projectId'] },
                    { $eq: ['$user_id', req.user.id] }
                  ]
                }
              }
            }
          ],
          as: 'membership'
        }
      },
      {
        $match: {
          'membership': { $ne: [] }
        }
      },
      {
        $facet: {
          myTasks: [
            { $match: { assigned_to: req.user.id } },
            { $count: 'count' }
          ],
          completed: [
            { $match: { assigned_to: req.user.id, status: 'done' } },
            { $count: 'count' }
          ],
          inProgress: [
            { $match: { assigned_to: req.user.id, status: 'in_progress' } },
            { $count: 'count' }
          ],
          overdue: [
            {
              $match: {
                assigned_to: req.user.id,
                status: { $ne: 'done' },
                due_date: { $lt: new Date() }
              }
            },
            { $count: 'count' }
          ]
        }
      },
      {
        $project: {
          my_tasks: { $arrayElemAt: ['$myTasks.count', 0] },
          completed: { $arrayElemAt: ['$completed.count', 0] },
          in_progress: { $arrayElemAt: ['$inProgress.count', 0] },
          overdue: { $arrayElemAt: ['$overdue.count', 0] }
        }
      }
    ]);

    const projectCount = await ProjectMembers.countDocuments({ user_id: req.user.id });

    const result = stats[0] || { my_tasks: 0, completed: 0, in_progress: 0, overdue: 0 };

    res.json({
      ...result,
      projects: projectCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getProjectTasks, createTask, updateTask, deleteTask, getMyTasks, getDashboardStats };
