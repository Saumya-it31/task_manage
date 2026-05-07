import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/dashboard" className="navbar-logo">
          ⬡ StackFlow
        </Link>
        <div className="navbar-links">
          <Link to="/dashboard" className={location.pathname === '/dashboard' ? 'active' : ''}>
            Dashboard
          </Link>
          <Link to="/projects" className={location.pathname.startsWith('/projects') ? 'active' : ''}>
            Projects
          </Link>
        </div>
        <div className="navbar-user">
          <span className="user-badge">{user?.role === 'admin' ? '👑' : '👤'}</span>
          <span className="user-name">{user?.name}</span>
          <button className="btn-secondary" onClick={handleLogout} style={{ padding: '6px 14px', fontSize: '13px' }}>
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
