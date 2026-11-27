import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANOMALY_CATEGORIES,
  analyzeBatchAnomalies,
  calculateBatchRiskScore,
} from '../src/utils/anomalyEngine.js';

const BASE_BATCH = {
  batchId: 'ORG-2026-9001',
  farmerName: 'Demo Farmer',
  farmName: 'Demo Organic Farm',
  farmLocation: 'Tekkali, Andhra Pradesh',
  cropName: 'Organic Tomato',
  quantity: 100,
  unit: 'kg',
  harvestDate: '2026-11-20',
  farmingMethod: 'Organic',
  status: 'Active',
  isDemo: true,
};

test('TEST 1: 100 kg created -> 100 kg received -> 95 kg dispatched produces NO quantity mismatch', () => {
  const batch = {
    ...BASE_BATCH,
    distributorReceivedQty: 100,
    distributorDispatchedQty: 95,
  };
  const events = [
    {
      eventId: 'E1',
      eventType: 'Batch Created',
      location: 'Tekkali, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T08:00:00.000Z',
    },
    {
      eventId: 'E2',
      eventType: 'Distributor Received',
      location: 'Visakhapatnam, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T14:00:00.000Z',
    },
    {
      eventId: 'E3',
      eventType: 'Distributor Dispatched',
      location: 'Visakhapatnam, AP',
      quantity: 95,
      unit: 'kg',
      eventTimestamp: '2026-11-20T16:00:00.000Z',
    },
  ];

  const result = analyzeBatchAnomalies(batch, events);
  assert.equal(result.alerts.length, 0);
  assert.equal(result.riskScore, 0);
  assert.equal(result.riskLevel, 'Low');
});

test('TEST 2: 100 kg created -> 120 kg dispatched triggers Critical quantity mismatch', () => {
  const batch = {
    ...BASE_BATCH,
    batchId: 'ORG-2026-9002',
    distributorReceivedQty: 100,
    distributorDispatchedQty: 120,
  };
  const events = [
    {
      eventId: 'E1',
      eventType: 'Batch Created',
      location: 'Tekkali, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T08:00:00.000Z',
    },
    {
      eventId: 'E2',
      eventType: 'Distributor Received',
      location: 'Visakhapatnam, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T14:00:00.000Z',
    },
    {
      eventId: 'E3',
      eventType: 'Distributor Dispatched',
      location: 'Visakhapatnam, AP',
      quantity: 120,
      unit: 'kg',
      eventTimestamp: '2026-11-20T16:00:00.000Z',
    },
  ];

  const result = analyzeBatchAnomalies(batch, events);
  const qtyAlert = result.alerts.find((a) => a.category === ANOMALY_CATEGORIES.QUANTITY_MISMATCH);
  assert.ok(qtyAlert, 'Expected QUANTITY_MISMATCH alert');
  assert.equal(qtyAlert.severity, 'Critical');
  assert.equal(qtyAlert.evidence.excessQuantity, 20);
  assert.equal(result.riskScore, 30);
});

test('TEST 3: Farmer -> Retailer (distributor stage missing) triggers MISSING_STAGE alert', () => {
  const batch = {
    ...BASE_BATCH,
    batchId: 'ORG-2026-9003',
    retailerReceivedQty: 100,
  };
  const events = [
    {
      eventId: 'E1',
      eventType: 'Batch Created',
      location: 'Tekkali, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T08:00:00.000Z',
    },
    {
      eventId: 'E2',
      eventType: 'Retailer Received',
      location: 'Hyderabad, TS',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-21T10:00:00.000Z',
    },
  ];

  const result = analyzeBatchAnomalies(batch, events);
  const missingAlert = result.alerts.find((a) => a.category === ANOMALY_CATEGORIES.MISSING_STAGE);
  assert.ok(missingAlert, 'Expected MISSING_STAGE alert');
  assert.equal(missingAlert.severity, 'High');
  assert.ok(result.riskScore >= 20);
});

test('TEST 4: Retailer receives before distributor dispatch triggers INVALID_SEQUENCE alert', () => {
  const batch = {
    ...BASE_BATCH,
    batchId: 'ORG-2026-9004',
    distributorReceivedQty: 100,
    distributorDispatchedQty: 100,
    retailerReceivedQty: 100,
  };
  const events = [
    {
      eventId: 'E1',
      eventType: 'Batch Created',
      location: 'Tekkali, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T08:00:00.000Z',
    },
    {
      eventId: 'E2',
      eventType: 'Distributor Received',
      location: 'Visakhapatnam, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T12:00:00.000Z',
    },
    {
      eventId: 'E3',
      eventType: 'Retailer Received',
      location: 'Visakhapatnam, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T14:00:00.000Z',
    },
    {
      eventId: 'E4',
      eventType: 'Distributor Dispatched',
      location: 'Visakhapatnam, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T18:00:00.000Z',
    },
  ];

  const result = analyzeBatchAnomalies(batch, events);
  const seqAlert = result.alerts.find((a) => a.category === ANOMALY_CATEGORIES.INVALID_SEQUENCE);
  assert.ok(seqAlert, 'Expected INVALID_SEQUENCE alert');
  assert.equal(seqAlert.severity, 'High');
});

test('TEST 5: Duplicate dispatch event triggers DUPLICATE_EVENT alert', () => {
  const batch = {
    ...BASE_BATCH,
    batchId: 'ORG-2026-9005',
    distributorReceivedQty: 100,
    distributorDispatchedQty: 50,
  };
  const events = [
    {
      eventId: 'E1',
      eventType: 'Batch Created',
      location: 'Tekkali, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T08:00:00.000Z',
    },
    {
      eventId: 'E2',
      eventType: 'Distributor Received',
      location: 'Visakhapatnam, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T12:00:00.000Z',
    },
    {
      eventId: 'E3',
      eventType: 'Distributor Dispatched',
      location: 'Visakhapatnam, AP',
      quantity: 50,
      unit: 'kg',
      eventTimestamp: '2026-11-20T14:00:00.000Z',
    },
    {
      eventId: 'E4',
      eventType: 'Distributor Dispatched',
      location: 'Visakhapatnam, AP',
      quantity: 50,
      unit: 'kg',
      eventTimestamp: '2026-11-20T15:00:00.000Z',
    },
  ];

  const result = analyzeBatchAnomalies(batch, events);
  const dupAlert = result.alerts.find((a) => a.category === ANOMALY_CATEGORIES.DUPLICATE_EVENT);
  assert.ok(dupAlert, 'Expected DUPLICATE_EVENT alert');
  assert.equal(dupAlert.severity, 'Medium');
});

test('Rule D & F: Suspicious location jump & unusual duration are detected accurately', () => {
  const batch = {
    ...BASE_BATCH,
    batchId: 'ORG-2026-9006',
    distributorReceivedQty: 100,
    distributorDispatchedQty: 100,
    retailerReceivedQty: 100,
  };
  // Visakhapatnam -> New Delhi (~1350 km) in 10 minutes
  const events = [
    {
      eventId: 'E1',
      eventType: 'Batch Created',
      location: 'Tekkali, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T06:00:00.000Z',
    },
    {
      eventId: 'E2',
      eventType: 'Distributor Received',
      location: 'Visakhapatnam, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T10:00:00.000Z',
    },
    {
      eventId: 'E3',
      eventType: 'Distributor Dispatched',
      location: 'Visakhapatnam, AP',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T12:00:00.000Z',
    },
    {
      eventId: 'E4',
      eventType: 'Retailer Received',
      location: 'Delhi, DL',
      quantity: 100,
      unit: 'kg',
      eventTimestamp: '2026-11-20T12:10:00.000Z',
    },
  ];

  const result = analyzeBatchAnomalies(batch, events);
  assert.ok(
    result.alerts.some((a) => a.category === ANOMALY_CATEGORIES.SUSPICIOUS_LOCATION),
    'Expected SUSPICIOUS_LOCATION alert'
  );
  assert.ok(
    result.alerts.some((a) => a.category === ANOMALY_CATEGORIES.UNUSUAL_TRANSPORT_DURATION),
    'Expected UNUSUAL_TRANSPORT_DURATION alert'
  );
});

test('Risk score avoids double-counting and ignores resolved alerts', () => {
  const summary = calculateBatchRiskScore([
    { category: ANOMALY_CATEGORIES.QUANTITY_MISMATCH, severity: 'Critical', resolutionStatus: 'Open' },
    { category: ANOMALY_CATEGORIES.QUANTITY_MISMATCH, severity: 'Critical', resolutionStatus: 'Open' },
    { category: ANOMALY_CATEGORIES.INVALID_SEQUENCE, severity: 'High', resolutionStatus: 'Resolved' },
  ]);
  assert.equal(summary.riskScore, 30);
  assert.equal(summary.riskLevel, 'Medium');
  assert.equal(summary.contributingReasons.length, 1);
});
