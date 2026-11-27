import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DistributorLayout } from '../../components/distributor/DistributorLayout';
import { DistributorOverview } from '../distributor/DistributorOverview';
import { DistributorReceivePage } from '../distributor/DistributorReceivePage';
import { DistributorDispatchPage } from '../distributor/DistributorDispatchPage';
import { DistributorSplitPage } from '../distributor/DistributorSplitPage';
import { DistributorBatchesPage } from '../distributor/DistributorBatchesPage';

export function DistributorDashboard() {
  return (
    <Routes>
      <Route element={<DistributorLayout />}>
        <Route index element={<DistributorOverview />} />
        <Route path="receive" element={<DistributorReceivePage />} />
        <Route path="dispatch" element={<DistributorDispatchPage />} />
        <Route path="split" element={<DistributorSplitPage />} />
        <Route path="batches" element={<DistributorBatchesPage />} />
        <Route path="*" element={<Navigate to="/dashboard/distributor" replace />} />
      </Route>
    </Routes>
  );
}
