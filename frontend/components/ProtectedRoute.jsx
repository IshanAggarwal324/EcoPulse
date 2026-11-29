import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2, ShieldAlert } from 'lucide-react';

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-bg gap-3 px-4">
        <Loader2 className="h-8 w-8 text-muted animate-spin" />
        <p className="text-muted text-sm">Verifying session...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles?.length && !roles.includes(user.role)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-bg gap-4 px-4">
        <ShieldAlert className="h-12 w-12 text-warning-text" />
        <h2 className="text-xl font-semibold text-fg">Access denied</h2>
        <p className="text-muted text-center max-w-md">
          Your account does not have permission to view this page.
        </p>
        <Link
          to="/"
          className="btn btn-secondary"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
