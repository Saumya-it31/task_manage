import './TaskCard.css';

export default function TaskCard({ task, showProject, onEdit, onDelete, compact }) {
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'done';

  const formatDate = (date) => {
    if (!date) return null;
    return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  return (
    <div className={`task-card ${compact ? 'compact' : ''} ${isOverdue ? 'overdue' : ''}`}>
      <div className="task-card-top">
        <div className="task-badges">
          <span className={`badge badge-${task.status}`}>{task.status.replace('_', ' ')}</span>
          <span className={`badge badge-${task.priority}`}>{task.priority}</span>
        </div>
        {(onEdit || onDelete) && (
          <div className="task-actions">
            {onEdit && <button className="action-btn" onClick={onEdit} title="Edit">✏️</button>}
            {onDelete && <button className="action-btn danger" onClick={onDelete} title="Delete">🗑️</button>}
          </div>
        )}
      </div>

      <h4 className="task-title">{task.title}</h4>

      {!compact && task.description && (
        <p className="task-desc">{task.description}</p>
      )}

      {showProject && task.project_name && (
        <div className="task-project">📁 {task.project_name}</div>
      )}

      <div className="task-footer">
        {task.assigned_to_name && (
          <div className="task-assignee">
            <div className="assignee-dot">{task.assigned_to_name[0]}</div>
            <span>{task.assigned_to_name}</span>
          </div>
        )}
        {task.due_date && (
          <span className={`task-due ${isOverdue ? 'overdue-text' : ''}`}>
            {isOverdue ? '⚠️ ' : '📅 '}{formatDate(task.due_date)}
          </span>
        )}
      </div>
    </div>
  );
}
