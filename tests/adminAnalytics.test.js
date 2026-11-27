import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdminOverviewStats,
  computeAnalyticsSeries,
  extractGeographicalSummary,
  filterByDateRange,
  paginateItems,
  toEpochMs,
} from '../src/utils/adminAnalytics.js';
import { buildCsvContent } from '../src/utils/csvExport.js';

test('toEpochMs parses Firestore-like timestamps and ISO strings', () => {
  assert.equal(toEpochMs({ toMillis: () => 1700000000000 }), 1700000000000);
  assert.equal(toEpochMs({ seconds: 1700000000 }), 1700000000000);
  assert.equal(toEpochMs('2026-05-01T00:00:00Z'), Date.parse('2026-05-01T00:00:00Z'));
  assert.equal(toEpochMs('not-a-date'), 0);
});

test('computeAdminOverviewStats accurately computes all 12 real-time KPIs', () => {
  const users = [
    { uid: 'u1', role: 'Farmer' },
    { uid: 'u2', role: 'Farmer' },
    { uid: 'u3', role: 'Distributor' },
    { uid: 'u4', role: 'Retailer' },
    { uid: 'u5', role: 'Admin' },
  ];
  const batches = [
    { batchId: 'B1', status: 'Active', supplyChainStage: 'Batch Created' },
    { batchId: 'B2', status: 'Active', supplyChainStage: 'Distributor Dispatched' },
    { batchId: 'B3', status: 'Completed', supplyChainStage: 'Retailer Accepted' },
  ];
  const alerts = [
    { alertId: 'A1', severity: 'Critical', resolutionStatus: 'Open' },
    { alertId: 'A2', severity: 'Critical', resolutionStatus: 'Resolved' },
    { alertId: 'A3', severity: 'High', resolutionStatus: 'Under Investigation' },
  ];

  const stats = computeAdminOverviewStats({ users, batches, alerts });
  assert.deepEqual(stats, {
    totalUsers: 5,
    totalFarmers: 2,
    totalDistributors: 1,
    totalRetailers: 1,
    totalBatches: 3,
    activeBatches: 2,
    completedBatches: 1,
    inTransitBatches: 1,
    totalAnomalies: 3,
    criticalAlerts: 1,
    pendingInvestigations: 2,
    resolvedAlerts: 1,
  });
});

test('filterByDateRange retains only records within requested window', () => {
  const nowMs = Date.parse('2026-05-15T12:00:00Z');
  const records = [
    { id: 'recent', createdAt: '2026-05-12T10:00:00Z' },
    { id: 'month', createdAt: '2026-04-25T10:00:00Z' },
    { id: 'old', createdAt: '2025-12-01T10:00:00Z' },
  ];

  assert.deepEqual(
    filterByDateRange(records, '7d', nowMs).map((r) => r.id),
    ['recent']
  );
  assert.deepEqual(
    filterByDateRange(records, '30d', nowMs).map((r) => r.id),
    ['recent', 'month']
  );
  assert.deepEqual(
    filterByDateRange(records, 'all', nowMs).map((r) => r.id),
    ['recent', 'month', 'old']
  );
});

test('computeAnalyticsSeries builds distributions and trends accurately', () => {
  const nowMs = Date.parse('2026-05-15T12:00:00Z');
  const series = computeAnalyticsSeries({
    users: [
      { role: 'Farmer', createdAt: '2026-05-10T00:00:00Z' },
      { role: 'Retailer', createdAt: '2026-05-11T00:00:00Z' },
    ],
    batches: [
      {
        batchId: 'B1',
        cropCategory: 'Grains',
        supplyChainStage: 'Batch Created',
        createdAt: '2026-05-10T00:00:00Z',
      },
      {
        batchId: 'B2',
        cropCategory: 'Grains',
        supplyChainStage: 'Distributor Dispatched',
        createdAt: '2026-05-11T00:00:00Z',
      },
    ],
    alerts: [
      {
        alertId: 'A1',
        category: 'QUANTITY_MISMATCH',
        severity: 'Critical',
        detectedAt: '2026-05-11T00:00:00Z',
      },
    ],
    discrepancies: [
      { createdAt: '2026-05-11T00:00:00Z', difference: -12.5 },
      { createdAt: '2026-05-11T05:00:00Z', difference: 7.5 },
    ],
    rangeKey: '30d',
    nowMs,
  });

  assert.equal(series.counts.batches, 2);
  assert.equal(series.batchesOverTime.length, 2);
  assert.equal(series.cropCategoryDistribution[0].label, 'Grains');
  assert.equal(series.cropCategoryDistribution[0].count, 2);
  assert.equal(series.severityDistribution.find((s) => s.label === 'Critical')?.count, 1);
  assert.equal(series.discrepancyTrends[0].count, 2);
  assert.equal(series.discrepancyTrends[0].totalAbsVariance, 20);
});

test('extractGeographicalSummary separates mappable coordinates from text-only locations', () => {
  const batches = [
    {
      batchId: 'ORG-2026-0001',
      cropName: 'Turmeric',
      farmLocation: 'Vijayawada, Andhra Pradesh',
      distributorLocation: 'Hyderabad, Telangana',
      retailLocation: 'Small Hamlet Store XYZ',
    },
  ];
  const alerts = [
    { alertId: 'A1', category: 'SUSPICIOUS_LOCATION', batchId: 'ORG-2026-0001' },
    { alertId: 'A2', category: 'QUANTITY_MISMATCH', batchId: 'ORG-2026-0001' },
  ];

  const geo = extractGeographicalSummary(batches, alerts);
  assert.equal(geo.nodes.length, 3);
  assert.equal(geo.mappableNodes.length, 2);
  assert.equal(geo.unmappedNodes.length, 1);
  assert.equal(geo.unmappedNodes[0].location, 'Small Hamlet Store XYZ');
  assert.equal(geo.locationAlerts.length, 1);
});

test('paginateItems clamps page boundaries and slices items accurately', () => {
  const items = [1, 2, 3, 4, 5];
  const p1 = paginateItems(items, 1, 2);
  assert.deepEqual(p1.items, [1, 2]);
  assert.equal(p1.totalPages, 3);

  const clamped = paginateItems(items, 99, 2);
  assert.equal(clamped.page, 3);
  assert.deepEqual(clamped.items, [5]);
});

test('buildCsvContent escapes quotes and neutralizes formula injection prefixes', () => {
  const csv = buildCsvContent(
    ['Batch', 'Formula'],
    [['ORG-2026-0001', '=cmd|"calc"!A0'], ['ORG-"2"', '+SUM(A1:A2)']]
  );
  const lines = csv.split('\r\n');
  assert.equal(lines[0], '"Batch","Formula"');
  assert.equal(lines[1], '"ORG-2026-0001","\'\=cmd|""calc""!A0"'.replace('\\=', '='));
  assert.ok(lines[2].includes('"\'+SUM(A1:A2)"'));
});
