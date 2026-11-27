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
import { mapFirestoreError } from './farmerService';
import { toEpochMs } from '../utils/adminAnalytics';

function assertDbReady() {
  if (!isFirebaseConfigured || !db) {
    const err = new Error('Firebase Firestore is not configured.');
    err.code = 'app/firebase-not-configured';
    throw err;
  }
}

export function subscribeAllUsersForAdmin(onData, onError) {
  assertDbReady();
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
      onData(list);
    },
    (err) => {
      if (onError) onError(mapFirestoreError(err));
    }
  );
}

export function subscribeDiscrepanciesForAdmin(onData, onError) {
  assertDbReady();
  return onSnapshot(
    collection(db, 'quantityDiscrepancies'),
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
      onData(list);
    },
    (err) => {
      if (onError) onError(mapFirestoreError(err));
    }
  );
}

export function subscribeAuditLogsForAdmin(onData, onError) {
  assertDbReady();
  return onSnapshot(
    collection(db, 'adminAuditLogs'),
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
      onData(list);
    },
    (err) => {
      if (onError) onError(mapFirestoreError(err));
    }
  );
}

export async function getAllSupplyChainEventsForAdmin() {
  assertDbReady();
  const snap = await getDocs(collection(db, 'supplyChainEvents'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => toEpochMs(b.eventTimestamp || b.createdAt) - toEpochMs(a.eventTimestamp || a.createdAt));
}

export async function getUserActivityForAdmin(uid) {
  assertDbReady();
  const [eventsSnap, farmerBatchesSnap, distBatchesSnap, retailerBatchesSnap] = await Promise.all([
    getDocs(query(collection(db, 'supplyChainEvents'), where('responsibleUserId', '==', uid))),
    getDocs(query(collection(db, 'batches'), where('farmerId', '==', uid))),
    getDocs(query(collection(db, 'batches'), where('distributorId', '==', uid))),
    getDocs(query(collection(db, 'batches'), where('assignedRetailerId', '==', uid))),
  ]);

  const batchMap = new Map();
  [...farmerBatchesSnap.docs, ...distBatchesSnap.docs, ...retailerBatchesSnap.docs].forEach((d) => {
    batchMap.set(d.id, { id: d.id, ...d.data() });
  });

  const events = eventsSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => toEpochMs(b.eventTimestamp || b.createdAt) - toEpochMs(a.eventTimestamp || a.createdAt));

  return {
    batches: Array.from(batchMap.values()),
    events,
  };
}

export async function updateUserAccountStatus({
  targetUser,
  nextStatus,
  reason = '',
  adminUid,
  adminName,
}) {
  assertDbReady();

  if (!targetUser?.uid) {
    throw new Error('Target user ID is missing.');
  }
  if (targetUser.uid === adminUid && nextStatus === 'Deactivated') {
    throw new Error('Administrators cannot deactivate their own active account.');
  }
  if (!['Active', 'Deactivated'].includes(nextStatus)) {
    throw new Error('Invalid account status.');
  }

  const userRef = doc(db, 'users', targetUser.uid);
  const auditRef = doc(collection(db, 'adminAuditLogs'));

  const batch = writeBatch(db);
  batch.update(userRef, {
    accountStatus: nextStatus,
    updatedAt: serverTimestamp(),
  });

  batch.set(auditRef, {
    logId: auditRef.id,
    action: nextStatus === 'Deactivated' ? 'User Account Deactivated' : 'User Account Activated',
    adminUid,
    adminName: String(adminName || 'Admin').trim(),
    targetType: 'user',
    targetId: targetUser.uid,
    reason: String(reason || `Account set to ${nextStatus}`).trim().slice(0, 400),
    details: `${targetUser.fullName} (${targetUser.email}, ${targetUser.role}) → ${nextStatus}`,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function getBatchReportBundle(batchId) {
  assertDbReady();
  const [batchSnap, publicSnap, eventsSnap, discSnap, alertsSnap] = await Promise.all([
    getDoc(doc(db, 'batches', batchId)),
    getDoc(doc(db, 'publicVerifications', batchId)),
    getDocs(query(collection(db, 'supplyChainEvents'), where('batchId', '==', batchId))),
    getDocs(query(collection(db, 'quantityDiscrepancies'), where('batchId', '==', batchId))),
    getDocs(query(collection(db, 'anomalyAlerts'), where('batchId', '==', batchId))),
  ]);

  if (!batchSnap.exists()) return null;

  return {
    batch: { id: batchSnap.id, ...batchSnap.data() },
    publicRecord: publicSnap.exists() ? publicSnap.data() : null,
    events: eventsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => toEpochMs(a.eventTimestamp || a.createdAt) - toEpochMs(b.eventTimestamp || b.createdAt)),
    discrepancies: discSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    alerts: alertsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
}
