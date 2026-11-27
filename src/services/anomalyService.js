import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import {
  analyzeBatchAnomalies,
  calculateBatchRiskScore,
} from '../utils/anomalyEngine';
import { mapFirestoreError } from './farmerService';

function assertDbReady() {
  if (!isFirebaseConfigured || !db) {
    const err = new Error('Firebase Firestore is not configured.');
    err.code = 'app/firebase-not-configured';
    throw err;
  }
}

function toEpochMs(ts) {
  if (!ts) return Date.now();
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Runs deterministic anomaly detection for a single batch using real Firestore records.
 * Preserves existing Admin resolutionStatus ('Under Investigation' / 'Resolved') so
 * re-analysis never erases Admin investigations.
 */
export async function runAnomalyAnalysisForBatch(batchId) {
  assertDbReady();
  if (!batchId) return null;

  const batchRef = doc(db, 'batches', batchId);
  const batchSnap = await getDoc(batchRef);
  if (!batchSnap.exists()) return null;

  const batchData = { id: batchSnap.id, ...batchSnap.data() };
  const eventsSnap = await getDocs(
    query(collection(db, 'supplyChainEvents'), where('batchId', '==', batchId))
  );
  const events = eventsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const analysis = analyzeBatchAnomalies(batchData, events);

  const existingAlertsSnap = await getDocs(
    query(collection(db, 'anomalyAlerts'), where('batchId', '==', batchId))
  );
  const existingMap = new Map(existingAlertsSnap.docs.map((d) => [d.id, d.data()]));

  const write = writeBatch(db);
  const mergedAlerts = [];

  for (const detected of analysis.alerts) {
    const prev = existingMap.get(detected.alertId);
    const alertRef = doc(db, 'anomalyAlerts', detected.alertId);
    const payload = {
      ...detected,
      isDemo: Boolean(batchData.isDemo),
      resolutionStatus: prev?.resolutionStatus || 'Open',
      updatedAt: serverTimestamp(),
    };

    if (prev) {
      write.update(alertRef, payload);
    } else {
      write.set(alertRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    mergedAlerts.push({
      ...detected,
      resolutionStatus: prev?.resolutionStatus || 'Open',
    });
  }

  for (const [id, prev] of existingMap.entries()) {
    if (!mergedAlerts.some((a) => a.alertId === id)) {
      mergedAlerts.push(prev);
    }
  }

  const riskSummary = calculateBatchRiskScore(mergedAlerts);
  const activeAlerts = mergedAlerts.filter((a) => a.resolutionStatus !== 'Resolved');
  const riskReasonStrings = riskSummary.contributingReasons.map(
    (r) => `${r.label} (+${r.points} pts): ${r.explanation}`
  );

  write.update(batchRef, {
    riskScore: riskSummary.riskScore,
    riskLevel: riskSummary.riskLevel,
    riskReasons: riskReasonStrings,
    hasDiscrepancy: Boolean(batchData.hasDiscrepancy || activeAlerts.length > 0),
    updatedAt: serverTimestamp(),
  });

  const publicRef = doc(db, 'publicVerifications', batchId);
  const publicSnap = await getDoc(publicRef);
  if (publicSnap.exists()) {
    write.update(publicRef, {
      riskScore: riskSummary.riskScore,
      riskLevel: riskSummary.riskLevel,
      riskReasons: riskReasonStrings,
      activeWarnings: activeAlerts.map((a) => a.explanation),
      updatedAt: serverTimestamp(),
    });
  }

  await write.commit();

  return {
    batchId,
    alerts: mergedAlerts,
    ...riskSummary,
  };
}

export function subscribeAllBatchesForAdmin(onData, onError) {
  assertDbReady();
  return onSnapshot(
    collection(db, 'batches'),
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => toEpochMs(b.updatedAt || b.createdAt) - toEpochMs(a.updatedAt || a.createdAt));
      onData(list);
    },
    (err) => {
      if (onError) onError(mapFirestoreError(err));
    }
  );
}

export function subscribeAllAlertsForAdmin(onData, onError) {
  assertDbReady();
  return onSnapshot(
    collection(db, 'anomalyAlerts'),
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => toEpochMs(b.detectedAt || b.updatedAt) - toEpochMs(a.detectedAt || a.updatedAt));
      onData(list);
    },
    (err) => {
      if (onError) onError(mapFirestoreError(err));
    }
  );
}

export async function getAlertInvestigation(alertId) {
  assertDbReady();
  const snap = await getDoc(doc(db, 'anomalyInvestigations', alertId));
  return snap.exists() ? snap.data() : null;
}

export async function updateAlertInvestigation({
  alertId,
  batchId,
  adminUid,
  adminName,
  nextStatus,
  investigationNotes,
  resolutionReason = '',
  isDemo = false,
}) {
  assertDbReady();

  const alertRef = doc(db, 'anomalyAlerts', alertId);
  const invRef = doc(db, 'anomalyInvestigations', alertId);
  const invSnap = await getDoc(invRef);
  const prevHistory = invSnap.exists() && Array.isArray(invSnap.data().auditHistory)
    ? invSnap.data().auditHistory
    : [];

  const auditEntry = {
    action: nextStatus === 'Resolved' ? 'Alert Resolved' : 'Investigation Updated',
    status: nextStatus,
    note: String(resolutionReason || investigationNotes || `Status set to ${nextStatus}`).trim(),
    actorUid: adminUid,
    actorName: String(adminName || 'Admin').trim(),
    timestamp: new Date().toISOString(),
  };

  const batch = writeBatch(db);
  batch.update(alertRef, {
    resolutionStatus: nextStatus,
    updatedAt: serverTimestamp(),
  });

  batch.set(
    invRef,
    {
      alertId,
      batchId,
      isDemo: Boolean(isDemo),
      investigationNotes: String(investigationNotes || '').trim(),
      resolutionReason: String(resolutionReason || '').trim(),
      investigatedByUid: adminUid,
      investigatedByName: String(adminName || 'Admin').trim(),
      auditHistory: [auditEntry, ...prevHistory].slice(0, 30),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  const auditLogRef = doc(collection(db, 'adminAuditLogs'));
  batch.set(auditLogRef, {
    logId: auditLogRef.id,
    action: nextStatus === 'Resolved' ? 'Alert Resolved' : 'Alert Investigation Updated',
    adminUid,
    adminName: String(adminName || 'Admin').trim(),
    targetType: 'alert',
    targetId: alertId,
    reason: String(
      resolutionReason || investigationNotes || `Alert status changed to ${nextStatus}`
    )
      .trim()
      .slice(0, 400),
    details: `Batch ${batchId} • New status: ${nextStatus}`,
    createdAt: serverTimestamp(),
  });

  await batch.commit();

  // Recalculate batch risk score & public warnings after resolution change
  await runAnomalyAnalysisForBatch(batchId);
}

const DEMO_BATCH_IDS = [
  'ORG-2026-9001',
  'ORG-2026-9002',
  'ORG-2026-9003',
  'ORG-2026-9004',
  'ORG-2026-9005',
];

export async function seedDemoScenarios(adminUid, adminName = 'ORIGINTRACE Admin') {
  assertDbReady();

  // Clear previous demo docs cleanly before re-seeding
  await resetDemoScenarios();

  const scenarios = [
    {
      batchId: 'ORG-2026-9001',
      title: 'TEST 1: Normal 5% Grading Shrinkage (No Anomaly)',
      cropName: 'Demo Organic Tomato',
      quantity: 100,
      distributorReceivedQty: 100,
      distributorDispatchedQty: 95,
      retailerReceivedQty: null,
      status: 'Active',
      stage: 'Distributor Dispatched',
      events: [
        {
          suffix: '1',
          eventType: 'Batch Created',
          prev: 'Produce Harvested',
          next: 'Batch Created',
          role: 'Farmer',
          name: 'Demo Farmer (Ramesh)',
          location: 'Tekkali, AP',
          quantity: 100,
          ts: '2026-11-20T08:00:00.000Z',
          notes: 'DEMO RECORD: 100 kg harvested at farm gate.',
        },
        {
          suffix: '2',
          eventType: 'Distributor Received',
          prev: 'Batch Created',
          next: 'Distributor Received',
          role: 'Distributor',
          name: 'Demo Distributor (Coastal Hub)',
          location: 'Visakhapatnam, AP',
          quantity: 100,
          ts: '2026-11-20T14:00:00.000Z',
          notes: 'DEMO RECORD: Received 100 kg intact.',
        },
        {
          suffix: '3',
          eventType: 'Distributor Dispatched',
          prev: 'Distributor Received',
          next: 'Distributor Dispatched',
          role: 'Distributor',
          name: 'Demo Distributor (Coastal Hub)',
          location: 'Visakhapatnam, AP',
          quantity: 95,
          ts: '2026-11-20T17:00:00.000Z',
          notes: 'DEMO RECORD: Dispatched 95 kg after 5 kg grading removal.',
        },
      ],
    },
    {
      batchId: 'ORG-2026-9002',
      title: 'TEST 2: Critical Quantity Mismatch (100 kg -> 120 kg)',
      cropName: 'Demo Organic Turmeric',
      quantity: 100,
      distributorReceivedQty: 100,
      distributorDispatchedQty: 120,
      retailerReceivedQty: null,
      status: 'Active',
      stage: 'Distributor Dispatched',
      events: [
        {
          suffix: '1',
          eventType: 'Batch Created',
          prev: 'Produce Harvested',
          next: 'Batch Created',
          role: 'Farmer',
          name: 'Demo Farmer (Lakshmi)',
          location: 'Tekkali, AP',
          quantity: 100,
          ts: '2026-11-21T08:00:00.000Z',
          notes: 'DEMO RECORD: 100 kg harvested.',
        },
        {
          suffix: '2',
          eventType: 'Distributor Received',
          prev: 'Batch Created',
          next: 'Distributor Received',
          role: 'Distributor',
          name: 'Demo Distributor (Hub B)',
          location: 'Visakhapatnam, AP',
          quantity: 100,
          ts: '2026-11-21T13:00:00.000Z',
          notes: 'DEMO RECORD: 100 kg received.',
        },
        {
          suffix: '3',
          eventType: 'Distributor Dispatched',
          prev: 'Distributor Received',
          next: 'Distributor Dispatched',
          role: 'Distributor',
          name: 'Demo Distributor (Hub B)',
          location: 'Visakhapatnam, AP',
          quantity: 120,
          ts: '2026-11-21T16:00:00.000Z',
          notes: 'DEMO RECORD: Dispatched 120 kg (exceeds available 100 kg).',
        },
      ],
    },
    {
      batchId: 'ORG-2026-9003',
      title: 'TEST 3: Missing Distributor Stage (Farmer -> Retailer)',
      cropName: 'Demo Organic Spinach',
      quantity: 100,
      distributorReceivedQty: null,
      distributorDispatchedQty: null,
      retailerReceivedQty: 100,
      status: 'Active',
      stage: 'Retailer Received',
      events: [
        {
          suffix: '1',
          eventType: 'Batch Created',
          prev: 'Produce Harvested',
          next: 'Batch Created',
          role: 'Farmer',
          name: 'Demo Farmer (Kiran)',
          location: 'Tekkali, AP',
          quantity: 100,
          ts: '2026-11-22T07:00:00.000Z',
          notes: 'DEMO RECORD: Created 100 kg at farm.',
        },
        {
          suffix: '2',
          eventType: 'Retailer Received',
          prev: 'Batch Created',
          next: 'Retailer Received',
          role: 'Retailer',
          name: 'Demo Retailer (GreenMart)',
          location: 'Hyderabad, TS',
          quantity: 100,
          ts: '2026-11-23T09:00:00.000Z',
          notes: 'DEMO RECORD: Received directly at retail without distributor record.',
        },
      ],
    },
    {
      batchId: 'ORG-2026-9004',
      title: 'TEST 4: Invalid Event Sequence (Retailer before Dispatch)',
      cropName: 'Demo Organic Mango',
      quantity: 100,
      distributorReceivedQty: 100,
      distributorDispatchedQty: 100,
      retailerReceivedQty: 100,
      status: 'Active',
      stage: 'Retailer Received',
      events: [
        {
          suffix: '1',
          eventType: 'Batch Created',
          prev: 'Produce Harvested',
          next: 'Batch Created',
          role: 'Farmer',
          name: 'Demo Farmer (Sita)',
          location: 'Tekkali, AP',
          quantity: 100,
          ts: '2026-11-23T08:00:00.000Z',
          notes: 'DEMO RECORD: Farm harvest registered.',
        },
        {
          suffix: '2',
          eventType: 'Distributor Received',
          prev: 'Batch Created',
          next: 'Distributor Received',
          role: 'Distributor',
          name: 'Demo Distributor (East Hub)',
          location: 'Visakhapatnam, AP',
          quantity: 100,
          ts: '2026-11-23T11:00:00.000Z',
          notes: 'DEMO RECORD: Distributor intake.',
        },
        {
          suffix: '3',
          eventType: 'Retailer Received',
          prev: 'Distributor Dispatched',
          next: 'Retailer Received',
          role: 'Retailer',
          name: 'Demo Retailer (Metro Fresh)',
          location: 'Visakhapatnam, AP',
          quantity: 100,
          ts: '2026-11-23T13:00:00.000Z',
          notes: 'DEMO RECORD: Retailer received timestamp is earlier than dispatch.',
        },
        {
          suffix: '4',
          eventType: 'Distributor Dispatched',
          prev: 'Distributor Received',
          next: 'Distributor Dispatched',
          role: 'Distributor',
          name: 'Demo Distributor (East Hub)',
          location: 'Visakhapatnam, AP',
          quantity: 100,
          ts: '2026-11-23T18:00:00.000Z',
          notes: 'DEMO RECORD: Dispatch logged with later timestamp.',
        },
      ],
    },
    {
      batchId: 'ORG-2026-9005',
      title: 'TEST 5: Duplicate Dispatch Event',
      cropName: 'Demo Organic Banana',
      quantity: 100,
      distributorReceivedQty: 100,
      distributorDispatchedQty: 50,
      retailerReceivedQty: null,
      status: 'Active',
      stage: 'Distributor Dispatched',
      events: [
        {
          suffix: '1',
          eventType: 'Batch Created',
          prev: 'Produce Harvested',
          next: 'Batch Created',
          role: 'Farmer',
          name: 'Demo Farmer (Mohan)',
          location: 'Tekkali, AP',
          quantity: 100,
          ts: '2026-11-24T08:00:00.000Z',
          notes: 'DEMO RECORD: Farm harvest registered.',
        },
        {
          suffix: '2',
          eventType: 'Distributor Received',
          prev: 'Batch Created',
          next: 'Distributor Received',
          role: 'Distributor',
          name: 'Demo Distributor (South Hub)',
          location: 'Visakhapatnam, AP',
          quantity: 100,
          ts: '2026-11-24T12:00:00.000Z',
          notes: 'DEMO RECORD: Received 100 kg.',
        },
        {
          suffix: '3',
          eventType: 'Distributor Dispatched',
          prev: 'Distributor Received',
          next: 'Distributor Dispatched',
          role: 'Distributor',
          name: 'Demo Distributor (South Hub)',
          location: 'Visakhapatnam, AP',
          quantity: 50,
          ts: '2026-11-24T14:00:00.000Z',
          notes: 'DEMO RECORD: First dispatch submission.',
        },
        {
          suffix: '4',
          eventType: 'Distributor Dispatched',
          prev: 'Distributor Received',
          next: 'Distributor Dispatched',
          role: 'Distributor',
          name: 'Demo Distributor (South Hub)',
          location: 'Visakhapatnam, AP',
          quantity: 50,
          ts: '2026-11-24T15:00:00.000Z',
          notes: 'DEMO RECORD: Duplicate dispatch submission.',
        },
      ],
    },
  ];

  for (const sc of scenarios) {
    const batchWrite = writeBatch(db);
    const batchRef = doc(db, 'batches', sc.batchId);

    batchWrite.set(batchRef, {
      batchId: sc.batchId,
      farmerId: adminUid,
      farmerName: sc.events[0].name,
      farmName: `DEMO SANDBOX — ${sc.title}`,
      cropName: sc.cropName,
      cropCategory: 'Vegetables',
      variety: 'Demo Test Variety',
      quantity: sc.quantity,
      unit: 'kg',
      harvestDate: '2026-11-20',
      farmLocation: 'Tekkali, AP',
      farmingMethod: 'Organic',
      certificationName: '',
      certificationId: '',
      cropImageUrl: '',
      cropImageName: '',
      notes: `Clearly labelled DEMO scenario (${sc.title}) — not real farmer data.`,
      status: sc.status,
      supplyChainStage: sc.stage,
      distributorId: sc.distributorReceivedQty ? adminUid : '',
      distributorName: sc.distributorReceivedQty ? 'Demo Distributor' : '',
      distributorReceivedQty: sc.distributorReceivedQty,
      distributorDispatchedQty: sc.distributorDispatchedQty,
      availableQtyForDispatch: 0,
      assignedRetailerId: sc.retailerReceivedQty ? adminUid : '',
      assignedRetailerName: sc.retailerReceivedQty ? 'Demo Retailer' : '',
      retailerReceivedQty: sc.retailerReceivedQty,
      hasDiscrepancy: false,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const publicHistory = sc.events.map((ev) => ({
      eventId: `${sc.batchId}-EV-${ev.suffix}`,
      action: ev.eventType,
      eventType: ev.eventType,
      previousStage: ev.prev,
      newStage: ev.next,
      status: sc.status,
      details: ev.notes,
      actorName: ev.name,
      actorRole: ev.role,
      location: ev.location,
      quantity: ev.quantity,
      unit: 'kg',
      transportRef: 'DEMO-TRUCK-01',
      supportingImageUrl: '',
      timestamp: ev.ts,
    }));

    batchWrite.set(doc(db, 'publicVerifications', sc.batchId), {
      batchId: sc.batchId,
      cropName: sc.cropName,
      cropCategory: 'Vegetables',
      variety: 'Demo Test Variety',
      quantity: sc.quantity,
      unit: 'kg',
      harvestDate: '2026-11-20',
      farmName: `DEMO SANDBOX — ${sc.title}`,
      farmerName: sc.events[0].name,
      farmLocation: 'Tekkali, AP',
      farmingMethod: 'Organic',
      certificationName: '',
      certificationId: '',
      certificationStatus: 'Not Provided',
      cropImageUrl: '',
      status: sc.status,
      supplyChainStage: sc.stage,
      anomalyFlag: false,
      anomalyReason: '',
      distributorName: sc.distributorReceivedQty ? 'Demo Distributor' : '',
      distributorLocation: sc.distributorReceivedQty ? 'Visakhapatnam, AP' : '',
      distributorReceivedQty: sc.distributorReceivedQty,
      distributorDispatchedQty: sc.distributorDispatchedQty,
      dispatchDestination: sc.distributorDispatchedQty ? 'Hyderabad, TS' : '',
      dispatchTransportRef: 'DEMO-TRUCK-01',
      retailerName: sc.retailerReceivedQty ? 'Demo Retailer' : '',
      retailLocation: sc.retailerReceivedQty ? 'Hyderabad, TS' : '',
      retailerReceivedQty: sc.retailerReceivedQty,
      retailerSold: false,
      parentBatchId: '',
      childBatches: [],
      discrepancies: [],
      history: publicHistory,
      riskScore: 0,
      riskLevel: 'Low',
      riskReasons: [],
      activeWarnings: [],
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const ev of sc.events) {
      const eventId = `${sc.batchId}-EV-${ev.suffix}`;
      batchWrite.set(doc(db, 'supplyChainEvents', eventId), {
        eventId,
        batchId: sc.batchId,
        eventType: ev.eventType,
        previousStage: ev.prev,
        newStage: ev.next,
        responsibleUserId: adminUid,
        responsibleUserName: adminName,
        responsibleRole: 'Admin',
        eventTimestamp: ev.ts,
        location: ev.location,
        quantity: ev.quantity,
        unit: 'kg',
        notes: ev.notes,
        transportRef: 'DEMO-TRUCK-01',
        supportingImageUrl: '',
        supportingImageName: '',
        isDemo: true,
        createdAt: serverTimestamp(),
      });
    }

    await batchWrite.commit();
    await runAnomalyAnalysisForBatch(sc.batchId);
  }
}

export async function resetDemoScenarios() {
  assertDbReady();

  const [demoEvents, demoAlerts, demoInvs, demoDiscs] = await Promise.all([
    getDocs(query(collection(db, 'supplyChainEvents'), where('isDemo', '==', true))),
    getDocs(query(collection(db, 'anomalyAlerts'), where('isDemo', '==', true))),
    getDocs(query(collection(db, 'anomalyInvestigations'), where('isDemo', '==', true))),
    getDocs(query(collection(db, 'quantityDiscrepancies'), where('isDemo', '==', true))),
  ]);

  const batch = writeBatch(db);
  for (const id of DEMO_BATCH_IDS) {
    batch.delete(doc(db, 'batches', id));
    batch.delete(doc(db, 'publicVerifications', id));
  }
  demoEvents.docs.forEach((d) => batch.delete(d.ref));
  demoAlerts.docs.forEach((d) => batch.delete(d.ref));
  demoInvs.docs.forEach((d) => batch.delete(d.ref));
  demoDiscs.docs.forEach((d) => batch.delete(d.ref));

  await batch.commit();
}
