import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function RoleRoute({ allowedRoles = [], children }) {
  const { isAuthenticated, dbUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-graphite text-cloud flex items-center justify-center text-xs font-mono">
        Verifying workspace access...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const currentRole = dbUser?.role || 'individual';
  if (allowedRoles.length > 0 && !allowedRoles.includes(currentRole)) {
    const fallbackRoute =
      currentRole === 'ca'
        ? '/ca/dashboard'
        : currentRole === 'business'
        ? '/business/dashboard'
        : '/individual/dashboard';
    return <Navigate to={fallbackRoute} replace />;
  }

  return children;
}