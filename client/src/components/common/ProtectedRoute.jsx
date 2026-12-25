import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function getDefaultRouteForRole(role) {
  switch (role) {
    case 'business':
      return '/business/dashboard';
    case 'ca':
      return '/ca/dashboard';
    case 'individual':
    default:
      return '/individual/dashboard';
  }
}

export function ProtectedRoute({ children, allowedRoles }) {
  const { firebaseUser, dbUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-graphite flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-sunshine border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!firebaseUser || !dbUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(dbUser.role)) {
    return <Navigate to={getDefaultRouteForRole(dbUser.role)} replace />;
  }

  return children;
}