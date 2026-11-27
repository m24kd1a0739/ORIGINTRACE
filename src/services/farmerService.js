import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import { runAnomalyAnalysisForBatch } from './anomalyService';

function assertDbReady() {
  if (!isFirebaseConfigured || !db) {
    const err = new Error('Firebase Firestore is not configured.');
    err.code = 'app/firebase-not-configured';
    throw err;
  }
}

export function mapFirestoreError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'app/firebase-not-configured':
      return error.message;
    case 'permission-denied':
      return 'Permission denied by Firestore security rules. Ensure you are signed in as a Farmer and rules are deployed.';
    case 'not-found':
      return 'Requested record was not found.';
    case 'unavailable':
      return 'Firestore service is temporarily unavailable. Check your internet connection.';
    default:
      return error?.message || 'An unexpected database error occurred.';
  }
}

function toEpochMs(ts) {
  if (!ts) return Date.now();
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getSupplyChainStage(status) {
  switch (status) {
    case 'Active':
      return 'Active in Supply Chain';
    case 'Completed':
      return 'Completed / Market Ready';
    case 'Pending':
    default:
      return 'Farm-Gate Registered';
  }
}

function getFarmerCertificationStatus(certificationName, certificationId) {
  const hasCert = Boolean(
    String(certificationName || '').trim() || String(certificationId || '').trim()
  );
  return hasCert ? 'Claimed' : 'Not Provided';
}

function buildPublicHistoryEntry({
  eventId = '',
  action,
  eventType = '',
  previousStage = '',
  newStage = '',
  status,
  details,
  actorName,
  actorRole,
  location = '',
  quantity = null,
  unit = '',
  transportRef = '',
  supportingImageUrl = '',
  timestampIso,
}) {
  return {
    eventId: String(eventId || '').slice(0, 80),
    action: String(action || eventType || 'Updated').slice(0, 80),
    eventType: String(eventType || action || 'Updated').slice(0, 80),
    previousStage: String(previousStage || '').slice(0, 80),
    newStage: String(newStage || '').slice(0, 80),
    status: String(status || 'Pending'),
    details: String(details || '').slice(0, 400),
    actorName: String(actorName || 'Verified Farmer').slice(0, 100),
    actorRole: String(actorRole || 'Farmer'),
    location: String(location || '').slice(0, 180),
    quantity: quantity !== null && quantity !== undefined ? Number(quantity) : null,
    unit: String(unit || '').slice(0, 20),
    transportRef: String(transportRef || '').slice(0, 140),
    supportingImageUrl: String(supportingImageUrl || ''),
    timestamp: timestampIso || new Date().toISOString(),
  };
}

export async function getFarmerProfile(uid) {
  assertDbReady();
  const ref = doc(db, 'farmerProfiles', uid);
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

export async function saveFarmerProfile(uid, profileData) {
  assertDbReady();

  const farmerProfileRef = doc(db, 'farmerProfiles', uid);
  const userRef = doc(db, 'users', uid);

  const existingSnap = await getDoc(farmerProfileRef);
  const batch = writeBatch(db);

  const cleanPayload = {
    uid,
    fullName: profileData.fullName.trim(),
    farmName: profileData.farmName.trim(),
    phone: profileData.phone.trim(),
    village: profileData.village.trim(),
    district: profileData.district.trim(),
    state: profileData.state.trim(),
    farmLocation: profileData.farmLocation.trim(),
    farmingMethod: profileData.farmingMethod,
    updatedAt: serverTimestamp(),
  };

  if (existingSnap.exists()) {
    batch.update(farmerProfileRef, cleanPayload);
  } else {
    batch.set(farmerProfileRef, {
      ...cleanPayload,
      createdAt: serverTimestamp(),
    });
  }

  batch.update(userRef, {
    fullName: cleanPayload.fullName,
    phone: cleanPayload.phone,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  const updatedSnap = await getDoc(farmerProfileRef);
  return updatedSnap.exists() ? updatedSnap.data() : cleanPayload;
}

export async function createProduceBatch({ farmerUid, farmerName, farmName = '', batchData }) {
  assertDbReady();

  const currentYear = new Date().getFullYear();
  const counterRef = doc(db, 'counters', `batches_${currentYear}`);

  const createdBatchId = await runTransaction(db, async (transaction) => {
    const counterSnap = await transaction.get(counterRef);
    const prevSeq = counterSnap.exists() ? Number(counterSnap.data().lastSeq || 0) : 0;
    const nextSeq = prevSeq + 1;
    const batchId = `ORG-${currentYear}-${String(nextSeq).padStart(4, '0')}`;
    const batchRef = doc(db, 'batches', batchId);

    const existingBatchSnap = await transaction.get(batchRef);
    if (existingBatchSnap.exists()) {
      throw new Error(`Batch ID collision detected for ${batchId}. Please retry.`);
    }

    if (counterSnap.exists()) {
      transaction.update(counterRef, {
        lastSeq: nextSeq,
        updatedAt: serverTimestamp(),
      });
    } else {
      transaction.set(counterRef, {
        lastSeq: nextSeq,
        updatedAt: serverTimestamp(),
      });
    }

    const cleanFarmerName = String(farmerName || 'Verified Farmer').trim();
    const cleanFarmName = String(farmName || '').trim();
    const certName = String(batchData.certificationName || '').trim();
    const certId = String(batchData.certificationId || '').trim();
    const detailsText = `${batchData.cropName.trim()} (${Number(batchData.quantity)} ${batchData.unit}) logged at farm gate.`;

    transaction.set(batchRef, {
      batchId,
      farmerId: farmerUid,
      farmerName: cleanFarmerName,
      farmName: cleanFarmName,
      cropName: batchData.cropName.trim(),
      cropCategory: batchData.cropCategory,
      variety: batchData.variety.trim(),
      quantity: Number(batchData.quantity),
      unit: batchData.unit,
      harvestDate: batchData.harvestDate,
      farmLocation: batchData.farmLocation.trim(),
      farmingMethod: batchData.farmingMethod,
      certificationName: certName,
      certificationId: certId,
      cropImageUrl: batchData.cropImageUrl || '',
      cropImageName: String(batchData.cropImageName || '').trim(),
      notes: String(batchData.notes || '').trim(),
      status: 'Pending',
      supplyChainStage: 'Batch Created',
      distributorId: '',
      assignedRetailerId: '',
      hasDiscrepancy: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const historyRef = doc(collection(db, 'batches', batchId, 'history'));
    transaction.set(historyRef, {
      action: 'Batch Created',
      status: 'Pending',
      details: detailsText,
      actorId: farmerUid,
      actorName: cleanFarmerName,
      actorRole: 'Farmer',
      createdAt: serverTimestamp(),
    });

    const eventRef = doc(collection(db, 'supplyChainEvents'));
    const harvestIso = batchData.harvestDate
      ? `${batchData.harvestDate}T08:00:00.000Z`
      : new Date().toISOString();
    const createdIso = new Date().toISOString();

    transaction.set(eventRef, {
      eventId: eventRef.id,
      batchId,
      eventType: 'Batch Created',
      previousStage: 'Produce Harvested',
      newStage: 'Batch Created',
      responsibleUserId: farmerUid,
      responsibleUserName: cleanFarmerName,
      responsibleRole: 'Farmer',
      eventTimestamp: createdIso,
      location: batchData.farmLocation.trim(),
      quantity: Number(batchData.quantity),
      unit: batchData.unit,
      notes: String(batchData.notes || detailsText).trim().slice(0, 1000),
      transportRef: '',
      supportingImageUrl: batchData.cropImageUrl || '',
      supportingImageName: String(batchData.cropImageName || '').trim(),
      createdAt: serverTimestamp(),
    });

    const publicRef = doc(db, 'publicVerifications', batchId);
    transaction.set(publicRef, {
      batchId,
      cropName: batchData.cropName.trim(),
      cropCategory: batchData.cropCategory,
      variety: batchData.variety.trim(),
      quantity: Number(batchData.quantity),
      unit: batchData.unit,
      harvestDate: batchData.harvestDate,
      farmName: cleanFarmName,
      farmerName: cleanFarmerName,
      farmLocation: batchData.farmLocation.trim(),
      farmingMethod: batchData.farmingMethod,
      certificationName: certName,
      certificationId: certId,
      certificationStatus: getFarmerCertificationStatus(certName, certId),
      cropImageUrl: batchData.cropImageUrl || '',
      status: 'Pending',
      supplyChainStage: 'Batch Created',
      anomalyFlag: false,
      anomalyReason: '',
      distributorName: '',
      distributorLocation: '',
      distributorReceivedQty: null,
      distributorDispatchedQty: null,
      dispatchDestination: '',
      dispatchTransportRef: '',
      retailerName: '',
      retailLocation: '',
      retailerReceivedQty: null,
      retailerSold: false,
      parentBatchId: '',
      childBatches: [],
      discrepancies: [],
      history: [
        buildPublicHistoryEntry({
          eventId: `${batchId}-HARVEST`,
          action: 'Produce Harvested',
          eventType: 'Produce Harvested',
          previousStage: 'Farm Registered',
          newStage: 'Produce Harvested',
          status: 'Pending',
          details: `${batchData.cropName.trim()} harvested at ${batchData.farmLocation.trim()}.`,
          actorName: cleanFarmerName,
          actorRole: 'Farmer',
          location: batchData.farmLocation.trim(),
          quantity: Number(batchData.quantity),
          unit: batchData.unit,
          timestampIso: harvestIso,
        }),
        buildPublicHistoryEntry({
          eventId: eventRef.id,
          action: 'Batch Created',
          eventType: 'Batch Created',
          previousStage: 'Produce Harvested',
          newStage: 'Batch Created',
          status: 'Pending',
          details: detailsText,
          actorName: cleanFarmerName,
          actorRole: 'Farmer',
          location: batchData.farmLocation.trim(),
          quantity: Number(batchData.quantity),
          unit: batchData.unit,
          supportingImageUrl: batchData.cropImageUrl || '',
          timestampIso: createdIso,
        }),
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return batchId;
  });

  await runAnomalyAnalysisForBatch(createdBatchId).catch(() => {});
  return createdBatchId;
}

export function subscribeFarmerBatches(farmerUid, onData, onError) {
  assertDbReady();

  const q = query(collection(db, 'batches'), where('farmerId', '==', farmerUid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
      onData(list);
    },
    (error) => {
      if (onError) onError(mapFirestoreError(error));
    }
  );
}

export async function getBatchById(batchId) {
  assertDbReady();
  const ref = doc(db, 'batches', batchId);
  const snap = await getDoc(ref);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getBatchHistory(batchId) {
  assertDbReady();
  const historyQuery = query(
    collection(db, 'batches', batchId, 'history'),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(historyQuery);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function updateFarmerBatch({
  batchId,
  farmerUid,
  farmerName,
  farmName = '',
  previousStatus,
  updates,
}) {
  assertDbReady();

  const batchRef = doc(db, 'batches', batchId);
  const historyRef = doc(collection(db, 'batches', batchId, 'history'));
  const publicRef = doc(db, 'publicVerifications', batchId);

  const existingPublicSnap = await getDoc(publicRef);
  const existingBatchSnap = await getDoc(batchRef);
  const batch = writeBatch(db);

  const certName = String(updates.certificationName || '').trim();
  const certId = String(updates.certificationId || '').trim();
  const cleanFarmerName = String(farmerName || existingBatchSnap.data()?.farmerName || 'Verified Farmer').trim();
  const cleanFarmName = String(farmName || existingBatchSnap.data()?.farmName || '').trim();

  const cleanUpdates = {
    cropName: updates.cropName.trim(),
    cropCategory: updates.cropCategory,
    variety: updates.variety.trim(),
    quantity: Number(updates.quantity),
    unit: updates.unit,
    harvestDate: updates.harvestDate,
    farmLocation: updates.farmLocation.trim(),
    farmingMethod: updates.farmingMethod,
    certificationName: certName,
    certificationId: certId,
    cropImageUrl: updates.cropImageUrl || '',
    cropImageName: String(updates.cropImageName || '').trim(),
    notes: String(updates.notes || '').trim(),
    status: updates.status,
    updatedAt: serverTimestamp(),
  };

  batch.update(batchRef, cleanUpdates);

  const statusChanged = previousStatus && previousStatus !== updates.status;
  const actionLabel = statusChanged
    ? `Status Updated to ${updates.status}`
    : 'Batch Details Updated';
  const detailsLabel = statusChanged
    ? `Status changed from ${previousStatus} to ${updates.status}.`
    : 'Farmer updated batch metadata or details.';

  batch.set(historyRef, {
    action: actionLabel,
    status: updates.status,
    details: detailsLabel,
    actorId: farmerUid,
    actorName: cleanFarmerName,
    actorRole: 'Farmer',
    createdAt: serverTimestamp(),
  });

  const existingHistory = existingPublicSnap.exists()
    ? Array.isArray(existingPublicSnap.data().history)
      ? existingPublicSnap.data().history
      : []
    : [];

  const nextHistory = [
    buildPublicHistoryEntry({
      action: actionLabel,
      status: updates.status,
      details: detailsLabel,
      actorName: cleanFarmerName,
      actorRole: 'Farmer',
    }),
    ...existingHistory,
  ].slice(0, 30);

  const publicPayload = {
    cropName: cleanUpdates.cropName,
    cropCategory: cleanUpdates.cropCategory,
    variety: cleanUpdates.variety,
    quantity: cleanUpdates.quantity,
    unit: cleanUpdates.unit,
    harvestDate: cleanUpdates.harvestDate,
    farmName: cleanFarmName,
    farmerName: cleanFarmerName,
    farmLocation: cleanUpdates.farmLocation,
    farmingMethod: cleanUpdates.farmingMethod,
    certificationName: certName,
    certificationId: certId,
    certificationStatus: getFarmerCertificationStatus(certName, certId),
    cropImageUrl: cleanUpdates.cropImageUrl,
    status: cleanUpdates.status,
    supplyChainStage: getSupplyChainStage(cleanUpdates.status),
    history: nextHistory,
    updatedAt: serverTimestamp(),
  };

  if (existingPublicSnap.exists()) {
    batch.update(publicRef, publicPayload);
  } else {
    batch.set(publicRef, {
      batchId,
      ...publicPayload,
      anomalyFlag: false,
      anomalyReason: '',
      createdAt: serverTimestamp(),
    });
  }

  await batch.commit();
  await runAnomalyAnalysisForBatch(batchId).catch(() => {});
}

export async function ensurePublicVerificationSynced(batchData) {
  assertDbReady();
  if (!batchData?.batchId) return;

  const publicRef = doc(db, 'publicVerifications', batchData.batchId);
  const snap = await getDoc(publicRef);
  if (snap.exists()) return;

  const historyDocs = await getBatchHistory(batchData.batchId);
  const publicHistory = historyDocs
    .map((entry) =>
      buildPublicHistoryEntry({
        action: entry.action,
        status: entry.status,
        details: entry.details,
        actorName: entry.actorName,
        actorRole: entry.actorRole,
        timestampIso:
          typeof entry.createdAt?.toDate === 'function'
            ? entry.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      })
    )
    .slice(0, 30);

  const certName = String(batchData.certificationName || '').trim();
  const certId = String(batchData.certificationId || '').trim();

  const write = writeBatch(db);
  write.set(publicRef, {
    batchId: batchData.batchId,
    cropName: batchData.cropName,
    cropCategory: batchData.cropCategory,
    variety: batchData.variety,
    quantity: Number(batchData.quantity),
    unit: batchData.unit,
    harvestDate: batchData.harvestDate,
    farmName: String(batchData.farmName || '').trim(),
    farmerName: String(batchData.farmerName || 'Verified Farmer').trim(),
    farmLocation: batchData.farmLocation,
    farmingMethod: batchData.farmingMethod,
    certificationName: certName,
    certificationId: certId,
    certificationStatus: getFarmerCertificationStatus(certName, certId),
    cropImageUrl: batchData.cropImageUrl || '',
    status: batchData.status || 'Pending',
    supplyChainStage: getSupplyChainStage(batchData.status),
    anomalyFlag: false,
    anomalyReason: '',
    history:
      publicHistory.length > 0
        ? publicHistory
        : [
            buildPublicHistoryEntry({
              action: 'Batch Registered',
              status: batchData.status || 'Pending',
              details: 'Farm-gate batch synced for public QR verification.',
              actorName: batchData.farmerName || 'Verified Farmer',
              actorRole: 'Farmer',
            }),
          ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await write.commit();
}
