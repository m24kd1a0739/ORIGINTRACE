import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getDashboardPathForRole } from '../utils/roles';
import './ProtectedRoute.css';

function AuthLoadingScreen({ message }) {
  return (
    <div className="ot-auth-loading" role="status" aria-live="polite">
      <div className="ot-auth-loading__card">
        <span className="ot-auth-loading__spinner" aria-hidden="true" />
        <p>{message}</p>
      </div>
    </div>
  );
}

export function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (loading) {
    return <AuthLoadingScreen message={t('auth.verifyingSession')} />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={getDashboardPathForRole(role)} replace />;
  }

  return children;
}

export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, role, loading } = useAuth();
  const { t } = useLanguage();

  if (loading) {
    return <AuthLoadingScreen message={t('auth.checkingSession')} />;
  }

  if (isAuthenticated && role) {
    return <Navigate to={getDashboardPathForRole(role)} replace />;
  }

  return children;
}
