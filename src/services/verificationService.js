import { doc, getDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import { isValidBatchId } from '../utils/qrUtils';

export async function getPublicBatchVerification(rawBatchId) {
  if (!isFirebaseConfigured || !db) {
    const err = new Error('Firebase is not configured.');
    err.code = 'app/firebase-not-configured';
    throw err;
  }

  const batchId = String(rawBatchId || '').trim().toUpperCase();
  if (!isValidBatchId(batchId)) {
    return { exists: false, invalidFormat: true, batchId, record: null };
  }

  const ref = doc(db, 'publicVerifications', batchId);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    return { exists: false, invalidFormat: false, batchId, record: null };
  }

  return {
    exists: true,
    invalidFormat: false,
    batchId,
    record: { id: snap.id, ...snap.data() },
  };
}
