import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import TaskCard from '../components/TaskCard';
import './ProjectDetail.css';

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('tasks');

  // Modals
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const [taskForm, setTaskForm] = useState({
    title: '', description: '', status: 'todo',
    priority: 'medium', due_date: '', assigned_to: ''
  });
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('member');
  const [formError, setFormError] = useState('');

  const fetchAll = async () => {
    try {
      const [projRes, taskRes] = await Promise.all([
        api.get(`/projects/${id}`),
        api.get(`/tasks/project/${id}`)
      ]);
      setProject(projRes.data);
      setTasks(taskRes.data);
    } catch (err) {
      if (err.response?.status === 403) navigate('/projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [id]);

  const isAdmin = project?.my_role === 'admin';

  const handleTaskSubmit = async e => {
    e.preventDefault();
    setFormError('');
    const payload = { ...taskForm };
    if (!payload.due_date) delete payload.due_date;
    if (!payload.assigned_to) delete payload.assigned_to;

    try {
      if (editingTask) {
        await api.put(`/tasks/${editingTask.id}`, payload);
      } else {
        await api.post(`/tasks/project/${id}`, payload);
      }
      setShowTaskModal(false);
      setEditingTask(null);
      setTaskForm({ title: '', description: '', status: 'todo', priority: 'medium', due_date: '', assigned_to: '' });
      fetchAll();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to save task');
    }
  };

  const handleDeleteTask = async taskId => {
    if (!confirm('Delete this task?')) return;
    await api.delete(`/tasks/${taskId}`);
    fetchAll();
  };

  const handleEditTask = task => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      due_date: task.due_date ? task.due_date.split('T')[0] : '',
      assigned_to: task.assigned_to || ''
    });
    setShowTaskModal(true);
  };

  const handleAddMember = async e => {
    e.preventDefault();
    setFormError('');
    try {
      await api.post(`/projects/${id}/members`, { email: memberEmail, role: memberRole });
      setShowMemberModal(false);
      setMemberEmail('');
      fetchAll();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to add member');
    }
  };

  const handleRemoveMember = async userId => {
    if (!confirm('Remove this member?')) return;
    await api.delete(`/projects/${id}/members/${userId}`);
    fetchAll();
  };

  const handleDeleteProject = async () => {
    if (!confirm('Delete this entire project? This cannot be undone.')) return;
    await api.delete(`/projects/${id}`);
    navigate('/projects');
  };

  const tasksByStatus = {
    todo: tasks.filter(t => t.status === 'todo'),
    in_progress: tasks.filter(t => t.status === 'in_progress'),
    done: tasks.filter(t => t.status === 'done')
  };

  if (loading) return <div className="loading">Loading project...</div>;
  if (!project) return null;

  return (
    <div className="project-detail">
      <div className="pd-header">
        <div>
          <div className="pd-breadcrumb" onClick={() => navigate('/projects')}>← Projects</div>
          <h1>{project.name}</h1>
          {project.description && <p className="pd-desc">{project.description}</p>}
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <>
              <button className="btn-secondary" onClick={() => { setFormError(''); setShowMemberModal(true); }}>
                + Add Member
              </button>
              <button className="btn-danger" onClick={handleDeleteProject}>Delete</button>
            </>
          )}
          <button className="btn-primary" onClick={() => {
            setEditingTask(null);
            setTaskForm({ title: '', description: '', status: 'todo', priority: 'medium', due_date: '', assigned_to: '' });
            setFormError('');
            setShowTaskModal(true);
          }}>
            + New Task
          </button>
        </div>
      </div>

      <div className="pd-tabs">
        <button className={activeTab === 'tasks' ? 'active' : ''} onClick={() => setActiveTab('tasks')}>
          Tasks ({tasks.length})
        </button>
        <button className={activeTab === 'board' ? 'active' : ''} onClick={() => setActiveTab('board')}>
          Board
        </button>
        <button className={activeTab === 'members' ? 'active' : ''} onClick={() => setActiveTab('members')}>
          Members ({project.members?.length})
        </button>
      </div>

      {activeTab === 'tasks' && (
        <div className="tasks-grid">
          {tasks.length === 0 ? (
            <div className="empty-state">No tasks yet. Create the first one!</div>
          ) : tasks.map(task => (
            <TaskCard
              key={task.id}
              task={task}
              onEdit={() => handleEditTask(task)}
              onDelete={() => handleDeleteTask(task.id)}
            />
          ))}
        </div>
      )}

      {activeTab === 'board' && (
        <div className="kanban-board">
          {Object.entries(tasksByStatus).map(([status, statusTasks]) => (
            <div key={status} className="kanban-col">
              <div className="kanban-col-header">
                <span className={`badge badge-${status}`}>{status.replace('_', ' ')}</span>
                <span className="kanban-count">{statusTasks.length}</span>
              </div>
              <div className="kanban-tasks">
                {statusTasks.map(task => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onEdit={() => handleEditTask(task)}
                    onDelete={() => handleDeleteTask(task.id)}
                    compact
                  />
                ))}
                {statusTasks.length === 0 && (
                  <div style={{ color: 'var(--text2)', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>
                    Empty
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'members' && (
        <div className="members-list">
          {project.members?.map(member => (
            <div key={member.id} className="member-row">
              <div className="member-avatar">{member.name[0].toUpperCase()}</div>
              <div className="member-info">
                <div className="member-name">{member.name}</div>
                <div className="member-email">{member.email}</div>
              </div>
              <span className={`badge ${member.role === 'admin' ? 'badge-high' : 'badge-todo'}`}>
                {member.role}
              </span>
              {isAdmin && member.id !== project.owner_id && (
                <button className="btn-danger" style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => handleRemoveMember(member.id)}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Task Modal */}
      {showTaskModal && (
        <div className="modal-overlay" onClick={() => setShowTaskModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>{editingTask ? 'Edit Task' : 'Create Task'}</h2>
            <form onSubmit={handleTaskSubmit}>
              <div className="form-group">
                <label>Title *</label>
                <input value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} required placeholder="Task title" />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea rows={2} value={taskForm.description} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} placeholder="Details..." />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label>Status</label>
                  <select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}>
                    <option value="todo">Todo</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Priority</label>
                  <select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Due Date</label>
                <input type="date" value={taskForm.due_date} onChange={e => setTaskForm({ ...taskForm, due_date: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Assign To</label>
                <select value={taskForm.assigned_to} onChange={e => setTaskForm({ ...taskForm, assigned_to: e.target.value })}>
                  <option value="">Unassigned</option>
                  {project.members?.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
              {formError && <p className="error-msg">{formError}</p>}
              <div className="flex gap-2 mt-4">
                <button type="button" className="btn-secondary w-full" onClick={() => setShowTaskModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary w-full">{editingTask ? 'Save' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      {showMemberModal && (
        <div className="modal-overlay" onClick={() => setShowMemberModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Add Member</h2>
            <form onSubmit={handleAddMember}>
              <div className="form-group">
                <label>User Email *</label>
                <input type="email" value={memberEmail} onChange={e => setMemberEmail(e.target.value)} required placeholder="colleague@example.com" />
              </div>
              <div className="form-group">
                <label>Role</label>
                <select value={memberRole} onChange={e => setMemberRole(e.target.value)}>
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              {formError && <p className="error-msg">{formError}</p>}
              <div className="flex gap-2 mt-4">
                <button type="button" className="btn-secondary w-full" onClick={() => setShowMemberModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary w-full">Add Member</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
