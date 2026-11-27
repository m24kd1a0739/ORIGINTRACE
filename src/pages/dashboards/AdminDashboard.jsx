import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminCommandOverview } from '../admin/AdminCommandOverview';
import { AdminUsersPage } from '../admin/AdminUsersPage';
import { AdminBatchesPage } from '../admin/AdminBatchesPage';
import { AdminOverview } from '../admin/AdminOverview';
import { AdminAnalyticsPage } from '../admin/AdminAnalyticsPage';
import { AdminGeographyPage } from '../admin/AdminGeographyPage';
import { AdminReportsPage } from '../admin/AdminReportsPage';
import { AdminAuditLogsPage } from '../admin/AdminAuditLogsPage';
import { AdminDemoPage } from '../admin/AdminDemoPage';

export function AdminDashboard() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<AdminCommandOverview />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="batches" element={<AdminBatchesPage />} />
        <Route path="anomalies" element={<AdminOverview />} />
        <Route path="analytics" element={<AdminAnalyticsPage />} />
        <Route path="geography" element={<AdminGeographyPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="audit" element={<AdminAuditLogsPage />} />
        <Route path="demo" element={<AdminDemoPage />} />
        <Route path="*" element={<Navigate to="/dashboard/admin" replace />} />
      </Route>
    </Routes>
  );
}
