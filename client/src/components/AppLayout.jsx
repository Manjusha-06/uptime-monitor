import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/">Uptime Monitor<span>.</span></Link>
        <div className="topbar-user">
          {user?.name && <span className="user-name">{user.name}</span>}
          <button className="button button-quiet" onClick={logout}>Sign out</button>
        </div>
      </header>
      <main className="main-content"><Outlet /></main>
    </div>
  );
}
