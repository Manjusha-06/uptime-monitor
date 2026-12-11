import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute() {
  const { token, user, ready } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  if (!ready || !user) return <div className="page-state">Loading your account…</div>;
  return <Outlet />;
}
