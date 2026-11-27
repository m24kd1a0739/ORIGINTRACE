import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { analyzeBatchAnomalies, calculateBatchRiskScore } from '../src/utils/anomalyEngine.js';

initializeApp();
const db = getFirestore();

async function evaluateAndPersistAnomalies(batchId) {
  if (!batchId) return;

  const batchRef = db.collection('batches').doc(batchId);
  const batchSnap = await batchRef.get();
  if (!batchSnap.exists) return;

  const batchData = batchSnap.data();
  const eventsSnap = await db
    .collection('supplyChainEvents')
    .where('batchId', '==', batchId)
    .get();

  const events = eventsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const analysis = analyzeBatchAnomalies(batchData, events);

  const existingAlertsSnap = await db
    .collection('anomalyAlerts')
    .where('batchId', '==', batchId)
    .get();
  const existingMap = new Map(existingAlertsSnap.docs.map((d) => [d.id, d.data()]));

  const writeBatch = db.batch();
  const mergedAlerts = [];

  for (const detected of analysis.alerts) {
    const prev = existingMap.get(detected.alertId);
    const resolutionStatus = prev?.resolutionStatus || 'Open';
    const alertRef = db.collection('anomalyAlerts').doc(detected.alertId);

    const alertDoc = {
      ...detected,
      resolutionStatus,
      createdAt: prev?.createdAt || FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    writeBatch.set(alertRef, alertDoc, { merge: true });
    mergedAlerts.push(alertDoc);
  }

  // Also include any previously resolved alerts still in DB for audit visibility
  for (const [id, prev] of existingMap.entries()) {
    if (!mergedAlerts.some((a) => a.alertId === id)) {
      mergedAlerts.push(prev);
    }
  }

  const riskSummary = calculateBatchRiskScore(mergedAlerts);
  const activeAlerts = mergedAlerts.filter((a) => a.resolutionStatus !== 'Resolved');

  writeBatch.update(batchRef, {
    riskScore: riskSummary.riskScore,
    riskLevel: riskSummary.riskLevel,
    riskReasons: riskSummary.contributingReasons.map((r) => `${r.label} (+${r.points})`),
    updatedAt: FieldValue.serverTimestamp(),
  });

  const publicRef = db.collection('publicVerifications').doc(batchId);
  const publicSnap = await publicRef.get();
  if (publicSnap.exists) {
    writeBatch.update(publicRef, {
      riskScore: riskSummary.riskScore,
      riskLevel: riskSummary.riskLevel,
      riskReasons: riskSummary.contributingReasons.map((r) => `${r.label} (+${r.points})`),
      activeWarnings: activeAlerts.map((a) => a.explanation),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await writeBatch.commit();
}

export const analyzeBatchOnWrite = onDocumentWritten('batches/{batchId}', async (event) => {
  await evaluateAndPersistAnomalies(event.params.batchId);
});

export const analyzeBatchOnEventCreate = onDocumentCreated(
  'supplyChainEvents/{eventId}',
  async (event) => {
    const data = event.data?.data();
    if (data?.batchId) {
      await evaluateAndPersistAnomalies(data.batchId);
    }
  }
);
