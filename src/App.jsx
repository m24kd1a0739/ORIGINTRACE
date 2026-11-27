import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ScanQrPage } from './pages/ScanQrPage';
import { VerifyBatchPage } from './pages/VerifyBatchPage';
import { FarmerDashboard } from './pages/dashboards/FarmerDashboard';
import { DistributorDashboard } from './pages/dashboards/DistributorDashboard';
import { RetailerDashboard } from './pages/dashboards/RetailerDashboard';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { ROLES, ROLE_DASHBOARD_PATHS } from './utils/roles';

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/scan" element={<ScanQrPage />} />
          <Route path="/verify/:batchId" element={<VerifyBatchPage />} />

          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />

          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />

          <Route
            path={`${ROLE_DASHBOARD_PATHS[ROLES.FARMER]}/*`}
            element={
              <ProtectedRoute allowedRoles={[ROLES.FARMER]}>
                <FarmerDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path={`${ROLE_DASHBOARD_PATHS[ROLES.DISTRIBUTOR]}/*`}
            element={
              <ProtectedRoute allowedRoles={[ROLES.DISTRIBUTOR]}>
                <DistributorDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path={`${ROLE_DASHBOARD_PATHS[ROLES.RETAILER]}/*`}
            element={
              <ProtectedRoute allowedRoles={[ROLES.RETAILER]}>
                <RetailerDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path={`${ROLE_DASHBOARD_PATHS[ROLES.ADMIN]}/*`}
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
      </LanguageProvider>
    </AuthProvider>
  );
}
