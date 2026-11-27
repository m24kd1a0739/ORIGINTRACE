import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { FarmerLayout } from '../../components/farmer/FarmerLayout';
import { FarmerOverview } from '../farmer/FarmerOverview';
import { CreateBatchPage } from '../farmer/CreateBatchPage';
import { MyBatchesPage } from '../farmer/MyBatchesPage';
import { BatchDetailsPage } from '../farmer/BatchDetailsPage';
import { FarmerProfilePage } from '../farmer/FarmerProfilePage';

export function FarmerDashboard() {
  return (
    <Routes>
      <Route element={<FarmerLayout />}>
        <Route index element={<FarmerOverview />} />
        <Route path="create-batch" element={<CreateBatchPage />} />
        <Route path="batches" element={<MyBatchesPage />} />
        <Route path="batches/:batchId" element={<BatchDetailsPage />} />
        <Route path="profile" element={<FarmerProfilePage />} />
        <Route path="*" element={<Navigate to="/dashboard/farmer" replace />} />
      </Route>
    </Routes>
  );
}
