import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANOMALY_CATEGORIES,
  analyzeBatchAnomalies,
} from '../src/utils/anomalyEngine.js';
import {
  evaluateCertificationStatus,
  evaluateVerificationStatus,
} from '../src/utils/verificationStatus.js';
import {
  extractBatchIdFromQrPayload,
  getVerificationUrl,
  isValidBatchId,
} from '../src/utils/qrUtils.js';
import {
  ROLES,
  getDashboardPathForRole,
  isAllowedSelfRegisterRole,
} from '../src/utils/roles.js';
import { validateBatchForm } from '../src/utils/farmerValidation.js';
import { validateDistributorDispatchForm } from '../src/utils/supplyChainValidation.js';

test('Stage 2 Journey: 100 kg Farmer -> 100 kg Distributor -> 95 kg Dispatched -> 95 kg Retailer -> Consumer Verification', () => {
  const batchId = 'ORG-2026-0001';
  const batch = {
    batchId,
    farmerName: 'Ravi Kumar',
    farmName: 'Green Valley Organic Farm',
    farmLocation: 'Tekkali, Srikakulam, Andhra Pradesh',
    cropName: 'Organic Tomato',
    cropCategory: 'Vegetables',
    variety: 'Arka Rakshak',
    quantity: 100,
    unit: 'kg',
    harvestDate: '2026-11-18',
    farmingMethod: 'Organic',
    certificationName: '',
    certificationId: '',
    status: 'Completed',
    supplyChainStage: 'Available to Consumer',
    distributorName: 'Coastal Organic Logistics',
    distributorLocation: 'Visakhapatnam, Andhra Pradesh',
    distributorReceivedQty: 100,
    distributorDispatchedQty: 95,
    dispatchDestination: 'Hyderabad Store Hub',
    retailerName: 'FreshLeaf Retail',
    retailLocation: 'Hyderabad, Telangana',
    retailerReceivedQty: 95,
    retailerSold: false,
  };

  const events = [
    {
      eventId: 'E-1',
      eventType: 'Batch Created',
      quantity: 100,
      unit: 'kg',
      location: 'Tekkali, Andhra Pradesh',
      eventTimestamp: '2026-11-18T08:00:00.000Z',
    },
    {
      eventId: 'E-2',
      eventType: 'Distributor Received',
      quantity: 100,
      unit: 'kg',
      location: 'Visakhapatnam, Andhra Pradesh',
      eventTimestamp: '2026-11-18T14:00:00.000Z',
    },
    {
      eventId: 'E-3',
      eventType: 'Distributor Dispatched',
      quantity: 95,
      unit: 'kg',
      location: 'Visakhapatnam, Andhra Pradesh',
      eventTimestamp: '2026-11-18T16:30:00.000Z',
    },
    {
      eventId: 'E-4',
      eventType: 'Retailer Received',
      quantity: 95,
      unit: 'kg',
      location: 'Hyderabad, Telangana',
      eventTimestamp: '2026-11-19T08:00:00.000Z',
    },
    {
      eventId: 'E-5',
      eventType: 'Available to Consumer',
      quantity: 95,
      unit: 'kg',
      location: 'Hyderabad, Telangana',
      eventTimestamp: '2026-11-19T09:00:00.000Z',
    },
  ];

  // 1. Anomaly engine must NOT flag normal 5% grading loss
  const analysis = analyzeBatchAnomalies(batch, events);
  assert.equal(analysis.alerts.length, 0);
  assert.equal(analysis.riskScore, 0);
  assert.equal(analysis.riskLevel, 'Low');

  // 2. Public QR URL & scanning payload extraction match exactly
  const qrUrl = getVerificationUrl(batchId);
  assert.ok(qrUrl.endsWith(`/verify/${batchId}`));
  assert.equal(extractBatchIdFromQrPayload(qrUrl), batchId);
  assert.equal(isValidBatchId(batchId), true);

  // 3. Consumer Verification status & honest certification status
  const publicRecord = {
    ...batch,
    certificationStatus: 'Not Provided',
    anomalyFlag: false,
    anomalyReason: '',
    history: events,
    discrepancies: [
      {
        stage: 'Distributor Dispatch',
        expectedQuantity: 100,
        actualQuantity: 95,
        difference: -5,
        unit: 'kg',
        reason: 'Distributor dispatched 95 kg from 100 kg received (-5 kg variance).',
      },
    ],
  };

  const verification = evaluateVerificationStatus(publicRecord);
  const certification = evaluateCertificationStatus(publicRecord);
  assert.equal(verification.status, 'Traceability Record Available');
  assert.equal(verification.tone, 'available');
  assert.equal(certification.status, 'Not Provided');
});

test('Stage 3 Scenario 7: Incomplete batch information and missing records handled honestly', () => {
  // Missing / non-positive quantity triggers Critical quantity anomaly
  const invalidQtyAnalysis = analyzeBatchAnomalies(
    { batchId: 'ORG-2026-0099', quantity: 0, unit: 'kg' },
    []
  );
  assert.equal(invalidQtyAnalysis.alerts.length, 1);
  assert.equal(invalidQtyAnalysis.alerts[0].category, ANOMALY_CATEGORIES.QUANTITY_MISMATCH);
  assert.equal(invalidQtyAnalysis.alerts[0].severity, 'Critical');

  // Pending farm-gate batch without farmName yields Incomplete Traceability
  const incompleteStatus = evaluateVerificationStatus({
    batchId: 'ORG-2026-0099',
    cropName: 'Organic Tomato',
    quantity: 100,
    unit: 'kg',
    harvestDate: '2026-11-18',
    farmName: '',
    farmLocation: 'Tekkali, AP',
    farmingMethod: 'Organic',
    status: 'Pending',
    history: [{ eventType: 'Batch Created' }],
  });
  assert.equal(incompleteStatus.status, 'Incomplete Traceability');
  assert.equal(incompleteStatus.tone, 'incomplete');

  // Non-existent batch yields Information Not Available
  const missingRecord = evaluateVerificationStatus(null);
  assert.equal(missingRecord.status, 'Information Not Available');
  assert.equal(missingRecord.tone, 'unavailable');
});

test('Stage 4 Security & Validation: Admin self-signup blocked, role paths isolated, form validators enforce bounds', () => {
  assert.equal(isAllowedSelfRegisterRole(ROLES.FARMER), true);
  assert.equal(isAllowedSelfRegisterRole(ROLES.DISTRIBUTOR), true);
  assert.equal(isAllowedSelfRegisterRole(ROLES.RETAILER), true);
  assert.equal(isAllowedSelfRegisterRole(ROLES.ADMIN), false);
  assert.equal(getDashboardPathForRole(ROLES.ADMIN), '/dashboard/admin');
  assert.equal(getDashboardPathForRole('UnknownRole'), '/login');

  const batchFormErrors = validateBatchForm(
    {
      cropName: 'T',
      cropCategory: '',
      variety: '',
      quantity: '-5',
      unit: 'kg',
      harvestDate: '',
      farmLocation: '',
      farmingMethod: 'Organic',
    },
    { requireImage: false }
  );
  assert.ok(batchFormErrors.cropName);
  assert.ok(batchFormErrors.quantity);

  const dispatchErrors = validateDistributorDispatchForm(
    {
      batchId: 'ORG-2026-0001',
      dispatchedQuantity: '120',
      dispatchLocation: 'Vizag Hub',
      destination: 'Hyderabad Store',
      retailerId: 'ret-1',
      dispatchDateTime: '2026-11-20T10:00',
      transportRef: 'AP-30-TR-1234',
    },
    100
  );
  assert.ok(dispatchErrors.dispatchedQuantity, 'Should block dispatch exceeding 100 kg available');
});
