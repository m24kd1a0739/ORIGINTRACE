import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RetailerLayout } from '../../components/retailer/RetailerLayout';
import { RetailerOverview } from '../retailer/RetailerOverview';
import { RetailerReceivePage } from '../retailer/RetailerReceivePage';
import { RetailerStockPage } from '../retailer/RetailerStockPage';

export function RetailerDashboard() {
  return (
    <Routes>
      <Route element={<RetailerLayout />}>
        <Route index element={<RetailerOverview />} />
        <Route path="receive" element={<RetailerReceivePage />} />
        <Route path="stock" element={<RetailerStockPage />} />
        <Route path="*" element={<Navigate to="/dashboard/retailer" replace />} />
      </Route>
    </Routes>
  );
}
