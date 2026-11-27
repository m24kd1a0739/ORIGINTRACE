import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import { isValidBatchId } from '../utils/qrUtils';
import { mapFirestoreError } from './farmerService';
import { runAnomalyAnalysisForBatch } from './anomalyService';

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

function getCertStatus(certName, certId, existingStatus = '') {
  if (existingStatus === 'Verified') return 'Verified';
  return String(certName || '').trim() || String(certId || '').trim()
    ? 'Claimed'
    : 'Not Provided';
}

function buildPublicTimelineEntry({
  eventId,
  eventType,
  previousStage,
  newStage,
  status,
  details,
  actorName,
  actorRole,
  location,
  quantity,
  unit,
  transportRef = '',
  supportingImageUrl = '',
  timestampIso,
}) {
  return {
    eventId: String(eventId || ''),
    action: String(eventType || 'Updated').slice(0, 80),
    eventType: String(eventType || 'Updated').slice(0, 80),
    previousStage: String(previousStage || '').slice(0, 80),
    newStage: String(newStage || '').slice(0, 80),
    status: String(status || 'Active'),
    details: String(details || '').slice(0, 400),
    actorName: String(actorName || 'Stakeholder').slice(0, 100),
    actorRole: String(actorRole || 'Distributor'),
    location: String(location || '').slice(0, 180),
    quantity: quantity !== null && quantity !== undefined ? Number(quantity) : null,
    unit: String(unit || ''),
    transportRef: String(transportRef || '').slice(0, 140),
    supportingImageUrl: String(supportingImageUrl || ''),
    timestamp: timestampIso || new Date().toISOString(),
  };
}

function buildPublicBaseFromBatch(batchData) {
  return {
    batchId: batchData.batchId,
    cropName: batchData.cropName,
    cropCategory: batchData.cropCategory,
    variety: batchData.variety,
    quantity: Number(batchData.quantity),
    unit: batchData.unit,
    harvestDate: batchData.harvestDate,
    farmName: String(batchData.farmName || ''),
    farmerName: String(batchData.farmerName || 'Verified Farmer'),
    farmLocation: batchData.farmLocation,
    farmingMethod: batchData.farmingMethod,
    certificationName: String(batchData.certificationName || ''),
    certificationId: String(batchData.certificationId || ''),
    certificationStatus: getCertStatus(
      batchData.certificationName,
      batchData.certificationId,
      batchData.certificationStatus
    ),
    cropImageUrl: batchData.cropImageUrl || '',
    anomalyFlag: false,
    anomalyReason: '',
  };
}

export async function ensureRetailerDirectoryEntry(uid, fullName) {
  assertDbReady();
  if (!uid || !fullName) return;
  await setDoc(
    doc(db, 'retailerDirectory', uid),
    {
      uid,
      fullName: String(fullName).trim(),
      role: 'Retailer',
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function getRetailerDirectory() {
  assertDbReady();
  const snap = await getDocs(collection(db, 'retailerDirectory'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(a.fullName || '').localeCompare(String(b.fullName || '')));
}

export async function lookupBatchById(rawBatchId) {
  assertDbReady();
  const batchId = String(rawBatchId || '').trim().toUpperCase();
  if (!isValidBatchId(batchId)) {
    throw new Error('Enter a valid Batch ID format (e.g. ORG-2026-0001).');
  }
  const snap = await getDoc(doc(db, 'batches', batchId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getBatchFullTimeline(batchId) {
  assertDbReady();
  const q = query(collection(db, 'supplyChainEvents'), where('batchId', '==', batchId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => toEpochMs(a.eventTimestamp || a.createdAt) - toEpochMs(b.eventTimestamp || b.createdAt));
}

export async function getBatchDiscrepancies(batchId) {
  assertDbReady();
  const q = query(collection(db, 'quantityDiscrepancies'), where('batchId', '==', batchId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
}

export async function getBatchRelationships(parentBatchId) {
  assertDbReady();
  const q = query(
    collection(db, 'batchRelationships'),
    where('parentBatchId', '==', parentBatchId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function subscribeDistributorBatches(distributorUid, onData, onError) {
  assertDbReady();
  const q = query(collection(db, 'batches'), where('distributorId', '==', distributorUid));
  return onSnapshot(
    q,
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

export function subscribeRetailerBatches(retailerUid, onData, onError) {
  assertDbReady();
  const q = query(collection(db, 'batches'), where('assignedRetailerId', '==', retailerUid));
  return onSnapshot(
    q,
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

export async function receiveBatchAsDistributor({
  batchId,
  distributorUid,
  distributorName,
  receivedQuantity,
  receivedDateTime,
  location,
  transportDetails,
  decision,
  notes = '',
  supportingImageUrl = '',
  supportingImageName = '',
}) {
  assertDbReady();

  const batchRef = doc(db, 'batches', batchId);
  const publicRef = doc(db, 'publicVerifications', batchId);
  const eventRef = doc(collection(db, 'supplyChainEvents'));
  const historyRef = doc(collection(db, 'batches', batchId, 'history'));

  const receivedQtyNum = Number(receivedQuantity);
  const eventIso = new Date(receivedDateTime).toISOString();
  const accepted = decision === 'accept';
  const cleanName = String(distributorName || 'Distributor').trim();

  const res = await runTransaction(db, async (transaction) => {
    const batchSnap = await transaction.get(batchRef);
    if (!batchSnap.exists()) {
      throw new Error(`Batch ${batchId} does not exist.`);
    }

    const batchData = batchSnap.data();
    if (batchData.distributorId && batchData.distributorId !== distributorUid) {
      throw new Error('This batch has already been claimed by another distributor.');
    }
    if (
      batchData.distributorId === distributorUid &&
      batchData.supplyChainStage &&
      batchData.supplyChainStage !== 'Batch Created' &&
      batchData.supplyChainStage !== 'Batch Registered' &&
      batchData.supplyChainStage !== 'Produce Harvested' &&
      batchData.supplyChainStage !== 'Delivery Rejected'
    ) {
      throw new Error(
        `Batch ${batchId} has already been processed at stage "${batchData.supplyChainStage}".`
      );
    }

    const publicSnap = await transaction.get(publicRef);
    const prevStage = batchData.supplyChainStage || 'Batch Created';
    const newStage = accepted ? 'Distributor Received' : 'Delivery Rejected';
    const nextStatus = accepted ? 'Active' : 'Rejected';

    const expectedQty = Number(batchData.quantity);
    const hasQtyMismatch = receivedQtyNum !== expectedQty;
    const diff = Number((receivedQtyNum - expectedQty).toFixed(3));
    const discrepancyReason = hasQtyMismatch
      ? `Distributor received ${receivedQtyNum} ${batchData.unit} against Farmer's ${expectedQty} ${batchData.unit} (${diff > 0 ? '+' : ''}${diff} ${batchData.unit} variance).`
      : '';

    let newDiscrepancyEntry = null;
    if (hasQtyMismatch) {
      const discRef = doc(collection(db, 'quantityDiscrepancies'));
      transaction.set(discRef, {
        discrepancyId: discRef.id,
        batchId,
        stage: 'Distributor Receiving',
        expectedQuantity: expectedQty,
        actualQuantity: receivedQtyNum,
        difference: diff,
        unit: batchData.unit,
        reportedByUid: distributorUid,
        reportedByName: cleanName,
        reportedByRole: 'Distributor',
        reason: discrepancyReason,
        status: 'Open',
        createdAt: serverTimestamp(),
      });
      newDiscrepancyEntry = {
        stage: 'Distributor Receiving',
        expectedQuantity: expectedQty,
        actualQuantity: receivedQtyNum,
        difference: diff,
        unit: batchData.unit,
        reason: discrepancyReason,
        timestamp: eventIso,
      };
    }

    transaction.update(batchRef, {
      distributorId: distributorUid,
      distributorName: cleanName,
      distributorReceivedQty: receivedQtyNum,
      availableQtyForDispatch: accepted ? receivedQtyNum : 0,
      distributorLocation: location.trim(),
      dispatchTransportRef: transportDetails.trim(),
      status: nextStatus,
      supplyChainStage: newStage,
      hasDiscrepancy: Boolean(batchData.hasDiscrepancy || hasQtyMismatch),
      updatedAt: serverTimestamp(),
    });

    const eventType = accepted ? 'Distributor Received' : 'Distributor Rejected';
    const detailsText = accepted
      ? `Accepted ${receivedQtyNum} ${batchData.unit} at ${location.trim()} (Transport: ${transportDetails.trim()}).`
      : `Delivery rejected at ${location.trim()}. ${notes.trim()}`;

    transaction.set(eventRef, {
      eventId: eventRef.id,
      batchId,
      eventType,
      previousStage: prevStage,
      newStage,
      responsibleUserId: distributorUid,
      responsibleUserName: cleanName,
      responsibleRole: 'Distributor',
      eventTimestamp: eventIso,
      location: location.trim(),
      quantity: receivedQtyNum,
      unit: batchData.unit,
      notes: String(notes || detailsText).trim().slice(0, 1000),
      transportRef: transportDetails.trim(),
      supportingImageUrl: supportingImageUrl || '',
      supportingImageName: String(supportingImageName || '').slice(0, 120),
      createdAt: serverTimestamp(),
    });

    transaction.set(historyRef, {
      action: eventType,
      status: nextStatus,
      details: detailsText.slice(0, 400),
      actorId: distributorUid,
      actorName: cleanName,
      actorRole: 'Distributor',
      createdAt: serverTimestamp(),
    });

    const existingPublic = publicSnap.exists() ? publicSnap.data() : null;
    const prevHistory = Array.isArray(existingPublic?.history) ? existingPublic.history : [];
    const prevDiscrepancies = Array.isArray(existingPublic?.discrepancies)
      ? existingPublic.discrepancies
      : [];

    const nextHistory = [
      ...prevHistory,
      buildPublicTimelineEntry({
        eventId: eventRef.id,
        eventType,
        previousStage: prevStage,
        newStage,
        status: nextStatus,
        details: detailsText,
        actorName: cleanName,
        actorRole: 'Distributor',
        location: location.trim(),
        quantity: receivedQtyNum,
        unit: batchData.unit,
        transportRef: transportDetails.trim(),
        supportingImageUrl,
        timestampIso: eventIso,
      }),
    ].slice(-40);

    const nextDiscrepancies = newDiscrepancyEntry
      ? [...prevDiscrepancies, newDiscrepancyEntry].slice(-20)
      : prevDiscrepancies;

    const publicUpdates = {
      status: nextStatus,
      supplyChainStage: newStage,
      distributorName: cleanName,
      distributorLocation: location.trim(),
      distributorReceivedQty: receivedQtyNum,
      dispatchTransportRef: transportDetails.trim(),
      history: nextHistory,
      discrepancies: nextDiscrepancies,
      updatedAt: serverTimestamp(),
    };

    if (existingPublic) {
      transaction.update(publicRef, publicUpdates);
    } else {
      transaction.set(publicRef, {
        ...buildPublicBaseFromBatch(batchData),
        ...publicUpdates,
        distributorDispatchedQty: null,
        dispatchDestination: '',
        retailerName: '',
        retailLocation: '',
        retailerReceivedQty: null,
        retailerSold: false,
        parentBatchId: batchData.parentBatchId || '',
        childBatches: [],
        createdAt: serverTimestamp(),
      });
    }

    return {
      batchId,
      stage: newStage,
      hasDiscrepancy: hasQtyMismatch,
      discrepancyReason,
    };
  });

  await runAnomalyAnalysisForBatch(batchId).catch(() => {});
  return res;
}

export async function dispatchBatchAsDistributor({
  batchId,
  distributorUid,
  distributorName,
  dispatchedQuantity,
  dispatchLocation,
  destination,
  retailerId,
  retailerName,
  dispatchDateTime,
  transportRef,
  notes = '',
  supportingImageUrl = '',
  supportingImageName = '',
}) {
  assertDbReady();

  const batchRef = doc(db, 'batches', batchId);
  const publicRef = doc(db, 'publicVerifications', batchId);
  const eventRef = doc(collection(db, 'supplyChainEvents'));
  const historyRef = doc(collection(db, 'batches', batchId, 'history'));

  const dispatchedQtyNum = Number(dispatchedQuantity);
  const eventIso = new Date(dispatchDateTime).toISOString();
  const cleanName = String(distributorName || 'Distributor').trim();
  const cleanRetailerName = String(retailerName || 'Assigned Retailer').trim();

  const res = await runTransaction(db, async (transaction) => {
    const batchSnap = await transaction.get(batchRef);
    if (!batchSnap.exists()) {
      throw new Error(`Batch ${batchId} not found.`);
    }

    const batchData = batchSnap.data();
    if (batchData.distributorId !== distributorUid) {
      throw new Error('You are not authorized to dispatch this batch.');
    }

    const available = Number(
      batchData.availableQtyForDispatch ?? batchData.distributorReceivedQty ?? batchData.quantity
    );
    if (dispatchedQtyNum > available) {
      throw new Error(
        `Cannot dispatch ${dispatchedQtyNum} ${batchData.unit}; only ${available} ${batchData.unit} available.`
      );
    }

    const publicSnap = await transaction.get(publicRef);
    const prevStage = batchData.supplyChainStage || 'Distributor Received';
    const newStage = 'Distributor Dispatched';

    const hasQtyMismatch = dispatchedQtyNum !== available;
    const diff = Number((dispatchedQtyNum - available).toFixed(3));
    const discrepancyReason = hasQtyMismatch
      ? `Distributor dispatched ${dispatchedQtyNum} ${batchData.unit} from ${available} ${batchData.unit} received (${diff} ${batchData.unit} unexplained variance).`
      : '';

    let newDiscrepancyEntry = null;
    if (hasQtyMismatch) {
      const discRef = doc(collection(db, 'quantityDiscrepancies'));
      transaction.set(discRef, {
        discrepancyId: discRef.id,
        batchId,
        stage: 'Distributor Dispatch',
        expectedQuantity: available,
        actualQuantity: dispatchedQtyNum,
        difference: diff,
        unit: batchData.unit,
        reportedByUid: distributorUid,
        reportedByName: cleanName,
        reportedByRole: 'Distributor',
        reason: discrepancyReason,
        status: 'Open',
        createdAt: serverTimestamp(),
      });
      newDiscrepancyEntry = {
        stage: 'Distributor Dispatch',
        expectedQuantity: available,
        actualQuantity: dispatchedQtyNum,
        difference: diff,
        unit: batchData.unit,
        reason: discrepancyReason,
        timestamp: eventIso,
      };
    }

    transaction.update(batchRef, {
      distributorDispatchedQty: dispatchedQtyNum,
      availableQtyForDispatch: 0,
      dispatchDestination: destination.trim(),
      dispatchTransportRef: transportRef.trim(),
      assignedRetailerId: retailerId.trim(),
      assignedRetailerName: cleanRetailerName,
      status: 'Active',
      supplyChainStage: newStage,
      hasDiscrepancy: Boolean(batchData.hasDiscrepancy || hasQtyMismatch),
      updatedAt: serverTimestamp(),
    });

    const detailsText = `Dispatched ${dispatchedQtyNum} ${batchData.unit} from ${dispatchLocation.trim()} to ${destination.trim()} (Vehicle: ${transportRef.trim()}) for Retailer: ${cleanRetailerName}.`;

    transaction.set(eventRef, {
      eventId: eventRef.id,
      batchId,
      eventType: 'Distributor Dispatched',
      previousStage: prevStage,
      newStage,
      responsibleUserId: distributorUid,
      responsibleUserName: cleanName,
      responsibleRole: 'Distributor',
      eventTimestamp: eventIso,
      location: dispatchLocation.trim(),
      quantity: dispatchedQtyNum,
      unit: batchData.unit,
      notes: String(notes || detailsText).trim().slice(0, 1000),
      transportRef: transportRef.trim(),
      supportingImageUrl: supportingImageUrl || '',
      supportingImageName: String(supportingImageName || '').slice(0, 120),
      createdAt: serverTimestamp(),
    });

    transaction.set(historyRef, {
      action: 'Distributor Dispatched',
      status: 'Active',
      details: detailsText.slice(0, 400),
      actorId: distributorUid,
      actorName: cleanName,
      actorRole: 'Distributor',
      createdAt: serverTimestamp(),
    });

    const existingPublic = publicSnap.exists() ? publicSnap.data() : null;
    const prevHistory = Array.isArray(existingPublic?.history) ? existingPublic.history : [];
    const prevDiscrepancies = Array.isArray(existingPublic?.discrepancies)
      ? existingPublic.discrepancies
      : [];

    const nextHistory = [
      ...prevHistory,
      buildPublicTimelineEntry({
        eventId: eventRef.id,
        eventType: 'Distributor Dispatched',
        previousStage: prevStage,
        newStage,
        status: 'Active',
        details: detailsText,
        actorName: cleanName,
        actorRole: 'Distributor',
        location: `${dispatchLocation.trim()} → ${destination.trim()}`,
        quantity: dispatchedQtyNum,
        unit: batchData.unit,
        transportRef: transportRef.trim(),
        supportingImageUrl,
        timestampIso: eventIso,
      }),
    ].slice(-40);

    const nextDiscrepancies = newDiscrepancyEntry
      ? [...prevDiscrepancies, newDiscrepancyEntry].slice(-20)
      : prevDiscrepancies;

    const publicUpdates = {
      status: 'Active',
      supplyChainStage: newStage,
      distributorDispatchedQty: dispatchedQtyNum,
      dispatchDestination: destination.trim(),
      dispatchTransportRef: transportRef.trim(),
      retailerName: cleanRetailerName,
      history: nextHistory,
      discrepancies: nextDiscrepancies,
      updatedAt: serverTimestamp(),
    };

    if (existingPublic) {
      transaction.update(publicRef, publicUpdates);
    } else {
      transaction.set(publicRef, {
        ...buildPublicBaseFromBatch(batchData),
        ...publicUpdates,
        distributorName: cleanName,
        distributorLocation: dispatchLocation.trim(),
        distributorReceivedQty: available,
        retailLocation: '',
        retailerReceivedQty: null,
        retailerSold: false,
        parentBatchId: batchData.parentBatchId || '',
        childBatches: [],
        createdAt: serverTimestamp(),
      });
    }

    return {
      batchId,
      hasDiscrepancy: hasQtyMismatch,
      discrepancyReason,
    };
  });

  await runAnomalyAnalysisForBatch(batchId).catch(() => {});
  return res;
}

export async function splitBatchAsDistributor({
  parentBatchId,
  distributorUid,
  distributorName,
  children,
  location,
}) {
  assertDbReady();

  const parentRef = doc(db, 'batches', parentBatchId);
  const parentPublicRef = doc(db, 'publicVerifications', parentBatchId);
  const cleanName = String(distributorName || 'Distributor').trim();
  const splitIso = new Date().toISOString();

  const res = await runTransaction(db, async (transaction) => {
    const parentSnap = await transaction.get(parentRef);
    if (!parentSnap.exists()) {
      throw new Error(`Parent batch ${parentBatchId} was not found.`);
    }

    const parent = parentSnap.data();
    if (parent.distributorId !== distributorUid) {
      throw new Error('You are not authorized to split this batch.');
    }

    const available = Number(
      parent.availableQtyForDispatch ?? parent.distributorReceivedQty ?? parent.quantity
    );
    const totalSplitQty = children.reduce((sum, item) => sum + Number(item.quantity), 0);

    if (totalSplitQty <= 0 || totalSplitQty > available) {
      throw new Error(
        `Total child quantity (${totalSplitQty} ${parent.unit}) exceeds available quantity (${available} ${parent.unit}).`
      );
    }

    const parentPublicSnap = await transaction.get(parentPublicRef);
    const existingChildIds = Array.isArray(parent.childBatchIds) ? parent.childBatchIds : [];
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let suffixIdx = existingChildIds.length;

    const plannedChildren = [];
    for (const item of children) {
      let candidateId = '';
      while (suffixIdx < alphabet.length * 2) {
        const suffix =
          suffixIdx < alphabet.length
            ? alphabet[suffixIdx]
            : `S${suffixIdx - alphabet.length + 1}`;
        candidateId = `${parentBatchId}-${suffix}`;
        suffixIdx += 1;
        const childSnap = await transaction.get(doc(db, 'batches', candidateId));
        if (!childSnap.exists()) break;
      }
      plannedChildren.push({
        childBatchId: candidateId,
        quantity: Number(item.quantity),
        notes: String(item.notes || '').trim(),
      });
    }

    const remainingQty = Number((available - totalSplitQty).toFixed(3));
    const prevStage = parent.supplyChainStage || 'Distributor Received';
    const nextParentChildIds = [
      ...existingChildIds,
      ...plannedChildren.map((c) => c.childBatchId),
    ];

    const parentEventRef = doc(collection(db, 'supplyChainEvents'));
    const parentDetails = `Split ${totalSplitQty} ${parent.unit} into ${plannedChildren.map((c) => `${c.childBatchId} (${c.quantity} ${parent.unit})`).join(', ')}. Remaining: ${remainingQty} ${parent.unit}.`;

    transaction.update(parentRef, {
      availableQtyForDispatch: remainingQty,
      childBatchIds: nextParentChildIds,
      supplyChainStage: 'Batch Split',
      status: remainingQty === 0 ? 'Completed' : 'Active',
      updatedAt: serverTimestamp(),
    });

    transaction.set(parentEventRef, {
      eventId: parentEventRef.id,
      batchId: parentBatchId,
      eventType: 'Batch Split',
      previousStage: prevStage,
      newStage: 'Batch Split',
      responsibleUserId: distributorUid,
      responsibleUserName: cleanName,
      responsibleRole: 'Distributor',
      eventTimestamp: splitIso,
      location: String(location || parent.distributorLocation || parent.farmLocation).trim(),
      quantity: totalSplitQty,
      unit: parent.unit,
      notes: parentDetails.slice(0, 1000),
      transportRef: parent.dispatchTransportRef || '',
      supportingImageUrl: '',
      supportingImageName: '',
      createdAt: serverTimestamp(),
    });

    const parentPublicData = parentPublicSnap.exists() ? parentPublicSnap.data() : null;
    const parentHistory = Array.isArray(parentPublicData?.history)
      ? parentPublicData.history
      : [];
    const existingPublicChildren = Array.isArray(parentPublicData?.childBatches)
      ? parentPublicData.childBatches
      : [];

    const newPublicChildren = [
      ...existingPublicChildren,
      ...plannedChildren.map((c) => ({
        batchId: c.childBatchId,
        quantity: c.quantity,
        unit: parent.unit,
      })),
    ].slice(0, 30);

    const updatedParentHistory = [
      ...parentHistory,
      buildPublicTimelineEntry({
        eventId: parentEventRef.id,
        eventType: 'Batch Split',
        previousStage: prevStage,
        newStage: 'Batch Split',
        status: remainingQty === 0 ? 'Completed' : 'Active',
        details: parentDetails,
        actorName: cleanName,
        actorRole: 'Distributor',
        location: String(location || parent.distributorLocation || parent.farmLocation).trim(),
        quantity: totalSplitQty,
        unit: parent.unit,
        timestampIso: splitIso,
      }),
    ].slice(-40);

    if (parentPublicData) {
      transaction.update(parentPublicRef, {
        supplyChainStage: 'Batch Split',
        status: remainingQty === 0 ? 'Completed' : 'Active',
        childBatches: newPublicChildren,
        history: updatedParentHistory,
        updatedAt: serverTimestamp(),
      });
    }

    for (const child of plannedChildren) {
      const childRef = doc(db, 'batches', child.childBatchId);
      const relId = `${parentBatchId}_${child.childBatchId}`;
      const relRef = doc(db, 'batchRelationships', relId);
      const childEventRef = doc(collection(db, 'supplyChainEvents'));
      const childPublicRef = doc(db, 'publicVerifications', child.childBatchId);

      transaction.set(childRef, {
        batchId: child.childBatchId,
        farmerId: parent.farmerId,
        farmerName: parent.farmerName,
        farmName: parent.farmName || '',
        cropName: parent.cropName,
        cropCategory: parent.cropCategory,
        variety: parent.variety,
        quantity: child.quantity,
        unit: parent.unit,
        harvestDate: parent.harvestDate,
        farmLocation: parent.farmLocation,
        farmingMethod: parent.farmingMethod,
        certificationName: parent.certificationName || '',
        certificationId: parent.certificationId || '',
        cropImageUrl: parent.cropImageUrl || '',
        cropImageName: parent.cropImageName || '',
        notes: child.notes || `Split child batch from ${parentBatchId}`,
        status: 'Active',
        supplyChainStage: 'Distributor Received',
        distributorId: distributorUid,
        distributorName: cleanName,
        distributorReceivedQty: child.quantity,
        availableQtyForDispatch: child.quantity,
        distributorLocation: String(
          location || parent.distributorLocation || parent.farmLocation
        ).trim(),
        assignedRetailerId: '',
        parentBatchId,
        hasDiscrepancy: Boolean(parent.hasDiscrepancy),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      transaction.set(relRef, {
        relationshipId: relId,
        parentBatchId,
        childBatchId: child.childBatchId,
        cropName: parent.cropName,
        childQuantity: child.quantity,
        unit: parent.unit,
        createdByUid: distributorUid,
        createdByName: cleanName,
        createdAt: serverTimestamp(),
      });

      const childNote = `Child batch created from ${parentBatchId} (${child.quantity} ${parent.unit}). ${child.notes}`;
      transaction.set(childEventRef, {
        eventId: childEventRef.id,
        batchId: child.childBatchId,
        eventType: 'Batch Split',
        previousStage: prevStage,
        newStage: 'Distributor Received',
        responsibleUserId: distributorUid,
        responsibleUserName: cleanName,
        responsibleRole: 'Distributor',
        eventTimestamp: splitIso,
        location: String(location || parent.distributorLocation || parent.farmLocation).trim(),
        quantity: child.quantity,
        unit: parent.unit,
        notes: childNote.trim().slice(0, 1000),
        transportRef: parent.dispatchTransportRef || '',
        supportingImageUrl: '',
        supportingImageName: '',
        createdAt: serverTimestamp(),
      });

      const inheritedHistory = [
        ...parentHistory.slice(0, 10),
        buildPublicTimelineEntry({
          eventId: childEventRef.id,
          eventType: 'Batch Split',
          previousStage: prevStage,
          newStage: 'Distributor Received',
          status: 'Active',
          details: childNote.trim(),
          actorName: cleanName,
          actorRole: 'Distributor',
          location: String(location || parent.distributorLocation || parent.farmLocation).trim(),
          quantity: child.quantity,
          unit: parent.unit,
          timestampIso: splitIso,
        }),
      ].slice(-40);

      transaction.set(childPublicRef, {
        ...buildPublicBaseFromBatch(parent),
        batchId: child.childBatchId,
        quantity: child.quantity,
        status: 'Active',
        supplyChainStage: 'Distributor Received',
        distributorName: cleanName,
        distributorLocation: String(
          location || parent.distributorLocation || parent.farmLocation
        ).trim(),
        distributorReceivedQty: child.quantity,
        distributorDispatchedQty: null,
        dispatchDestination: '',
        dispatchTransportRef: '',
        retailerName: '',
        retailLocation: '',
        retailerReceivedQty: null,
        retailerSold: false,
        parentBatchId,
        childBatches: [],
        discrepancies: [],
        history: inheritedHistory,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return plannedChildren;
  });

  await runAnomalyAnalysisForBatch(parentBatchId).catch(() => {});
  await Promise.all(
    res.map((child) => runAnomalyAnalysisForBatch(child.childBatchId).catch(() => {}))
  );
  return res;
}

export async function receiveBatchAsRetailer({
  batchId,
  retailerUid,
  retailerName,
  receivedQuantity,
  retailLocation,
  receivedDateTime,
  decision,
  notes = '',
  supportingImageUrl = '',
  supportingImageName = '',
}) {
  assertDbReady();

  const batchRef = doc(db, 'batches', batchId);
  const publicRef = doc(db, 'publicVerifications', batchId);
  const eventRef = doc(collection(db, 'supplyChainEvents'));
  const historyRef = doc(collection(db, 'batches', batchId, 'history'));

  const receivedQtyNum = Number(receivedQuantity);
  const eventIso = new Date(receivedDateTime).toISOString();
  const accepted = decision === 'accept';
  const cleanName = String(retailerName || 'Retailer').trim();

  const res = await runTransaction(db, async (transaction) => {
    const batchSnap = await transaction.get(batchRef);
    if (!batchSnap.exists()) {
      throw new Error(`Batch ${batchId} not found.`);
    }

    const batchData = batchSnap.data();
    if (batchData.assignedRetailerId !== retailerUid) {
      throw new Error('This batch is not assigned to your retailer account.');
    }
    if (
      batchData.supplyChainStage === 'Retailer Received' ||
      batchData.supplyChainStage === 'Available to Consumer' ||
      batchData.supplyChainStage === 'Batch Sold / Closed'
    ) {
      throw new Error(
        `Batch ${batchId} has already been accepted at retail (${batchData.supplyChainStage}).`
      );
    }

    const publicSnap = await transaction.get(publicRef);
    const prevStage = batchData.supplyChainStage || 'Distributor Dispatched';
    const newStage = accepted ? 'Retailer Received' : 'Delivery Rejected';
    const nextStatus = accepted ? 'Active' : 'Rejected';

    const expectedQty = Number(
      batchData.distributorDispatchedQty ?? batchData.distributorReceivedQty ?? batchData.quantity
    );
    const hasQtyMismatch = receivedQtyNum !== expectedQty;
    const diff = Number((receivedQtyNum - expectedQty).toFixed(3));
    const discrepancyReason = hasQtyMismatch
      ? `Retailer received ${receivedQtyNum} ${batchData.unit} against Distributor's ${expectedQty} ${batchData.unit} dispatched (${diff > 0 ? '+' : ''}${diff} ${batchData.unit} variance).`
      : '';

    let newDiscrepancyEntry = null;
    if (hasQtyMismatch) {
      const discRef = doc(collection(db, 'quantityDiscrepancies'));
      transaction.set(discRef, {
        discrepancyId: discRef.id,
        batchId,
        stage: 'Retailer Receiving',
        expectedQuantity: expectedQty,
        actualQuantity: receivedQtyNum,
        difference: diff,
        unit: batchData.unit,
        reportedByUid: retailerUid,
        reportedByName: cleanName,
        reportedByRole: 'Retailer',
        reason: discrepancyReason,
        status: 'Open',
        createdAt: serverTimestamp(),
      });
      newDiscrepancyEntry = {
        stage: 'Retailer Receiving',
        expectedQuantity: expectedQty,
        actualQuantity: receivedQtyNum,
        difference: diff,
        unit: batchData.unit,
        reason: discrepancyReason,
        timestamp: eventIso,
      };
    }

    transaction.update(batchRef, {
      retailerReceivedQty: receivedQtyNum,
      retailLocation: retailLocation.trim(),
      retailerSold: false,
      status: nextStatus,
      supplyChainStage: newStage,
      hasDiscrepancy: Boolean(batchData.hasDiscrepancy || hasQtyMismatch),
      updatedAt: serverTimestamp(),
    });

    const eventType = accepted ? 'Retailer Received' : 'Retailer Rejected';
    const detailsText = accepted
      ? `Retailer accepted ${receivedQtyNum} ${batchData.unit} at ${retailLocation.trim()}.`
      : `Retailer rejected delivery at ${retailLocation.trim()}. ${notes.trim()}`;

    transaction.set(eventRef, {
      eventId: eventRef.id,
      batchId,
      eventType,
      previousStage: prevStage,
      newStage,
      responsibleUserId: retailerUid,
      responsibleUserName: cleanName,
      responsibleRole: 'Retailer',
      eventTimestamp: eventIso,
      location: retailLocation.trim(),
      quantity: receivedQtyNum,
      unit: batchData.unit,
      notes: String(notes || detailsText).trim().slice(0, 1000),
      transportRef: batchData.dispatchTransportRef || '',
      supportingImageUrl: supportingImageUrl || '',
      supportingImageName: String(supportingImageName || '').slice(0, 120),
      createdAt: serverTimestamp(),
    });

    transaction.set(historyRef, {
      action: eventType,
      status: nextStatus,
      details: detailsText.slice(0, 400),
      actorId: retailerUid,
      actorName: cleanName,
      actorRole: 'Retailer',
      createdAt: serverTimestamp(),
    });

    const existingPublic = publicSnap.exists() ? publicSnap.data() : null;
    const prevHistory = Array.isArray(existingPublic?.history) ? existingPublic.history : [];
    const prevDiscrepancies = Array.isArray(existingPublic?.discrepancies)
      ? existingPublic.discrepancies
      : [];

    const nextHistory = [
      ...prevHistory,
      buildPublicTimelineEntry({
        eventId: eventRef.id,
        eventType,
        previousStage: prevStage,
        newStage,
        status: nextStatus,
        details: detailsText,
        actorName: cleanName,
        actorRole: 'Retailer',
        location: retailLocation.trim(),
        quantity: receivedQtyNum,
        unit: batchData.unit,
        supportingImageUrl,
        timestampIso: eventIso,
      }),
    ].slice(-40);

    const nextDiscrepancies = newDiscrepancyEntry
      ? [...prevDiscrepancies, newDiscrepancyEntry].slice(-20)
      : prevDiscrepancies;

    if (existingPublic) {
      transaction.update(publicRef, {
        status: nextStatus,
        supplyChainStage: newStage,
        retailerName: cleanName,
        retailLocation: retailLocation.trim(),
        retailerReceivedQty: receivedQtyNum,
        retailerSold: false,
        history: nextHistory,
        discrepancies: nextDiscrepancies,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      batchId,
      stage: newStage,
      hasDiscrepancy: hasQtyMismatch,
      discrepancyReason,
    };
  });

  await runAnomalyAnalysisForBatch(batchId).catch(() => {});
  return res;
}

export async function updateRetailerStockStage({
  batchId,
  retailerUid,
  retailerName,
  mode, // 'publish' | 'close'
  notes = '',
}) {
  assertDbReady();

  const batchRef = doc(db, 'batches', batchId);
  const publicRef = doc(db, 'publicVerifications', batchId);
  const eventRef = doc(collection(db, 'supplyChainEvents'));
  const historyRef = doc(collection(db, 'batches', batchId, 'history'));

  const cleanName = String(retailerName || 'Retailer').trim();
  const eventIso = new Date().toISOString();

  const res = await runTransaction(db, async (transaction) => {
    const batchSnap = await transaction.get(batchRef);
    if (!batchSnap.exists()) {
      throw new Error(`Batch ${batchId} not found.`);
    }

    const batchData = batchSnap.data();
    if (batchData.assignedRetailerId !== retailerUid) {
      throw new Error('Unauthorized action on this batch.');
    }
    if (batchData.supplyChainStage === 'Batch Sold / Closed') {
      throw new Error(`Batch ${batchId} is already marked Sold / Closed.`);
    }
    if (mode === 'publish' && batchData.supplyChainStage === 'Available to Consumer') {
      throw new Error(`Batch ${batchId} is already marked Available to Consumer.`);
    }
    if (
      batchData.retailerReceivedQty === null ||
      batchData.retailerReceivedQty === undefined ||
      batchData.supplyChainStage === 'Distributor Dispatched'
    ) {
      throw new Error('Accept the delivery first before updating retail shelf availability.');
    }

    const publicSnap = await transaction.get(publicRef);
    const prevStage = batchData.supplyChainStage || 'Retailer Received';
    const isClose = mode === 'close';
    const newStage = isClose ? 'Batch Sold / Closed' : 'Available to Consumer';
    const eventType = isClose ? 'Batch Sold / Closed' : 'Available to Consumer';
    const nextStatus = 'Completed';
    const qty = Number(batchData.retailerReceivedQty ?? batchData.quantity);
    const location = batchData.retailLocation || batchData.dispatchDestination || 'Retail Store';
    const detailsText = isClose
      ? `Stock sold / closed at ${location}. ${notes}`.trim()
      : `Produce placed on retail shelves and available to consumers at ${location}.`.trim();

    transaction.update(batchRef, {
      status: nextStatus,
      supplyChainStage: newStage,
      retailerSold: isClose,
      updatedAt: serverTimestamp(),
    });

    transaction.set(eventRef, {
      eventId: eventRef.id,
      batchId,
      eventType,
      previousStage: prevStage,
      newStage,
      responsibleUserId: retailerUid,
      responsibleUserName: cleanName,
      responsibleRole: 'Retailer',
      eventTimestamp: eventIso,
      location,
      quantity: qty,
      unit: batchData.unit,
      notes: String(notes || detailsText).trim().slice(0, 1000),
      transportRef: '',
      supportingImageUrl: '',
      supportingImageName: '',
      createdAt: serverTimestamp(),
    });

    transaction.set(historyRef, {
      action: eventType,
      status: nextStatus,
      details: detailsText.slice(0, 400),
      actorId: retailerUid,
      actorName: cleanName,
      actorRole: 'Retailer',
      createdAt: serverTimestamp(),
    });

    if (publicSnap.exists()) {
      const prevHistory = Array.isArray(publicSnap.data().history)
        ? publicSnap.data().history
        : [];
      transaction.update(publicRef, {
        status: nextStatus,
        supplyChainStage: newStage,
        retailerSold: isClose,
        history: [
          ...prevHistory,
          buildPublicTimelineEntry({
            eventId: eventRef.id,
            eventType,
            previousStage: prevStage,
            newStage,
            status: nextStatus,
            details: detailsText,
            actorName: cleanName,
            actorRole: 'Retailer',
            location,
            quantity: qty,
            unit: batchData.unit,
            timestampIso: eventIso,
          }),
        ].slice(-40),
        updatedAt: serverTimestamp(),
      });
    }
  });

  await runAnomalyAnalysisForBatch(batchId).catch(() => {});
}
