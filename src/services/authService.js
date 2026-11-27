import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import { ALL_VALID_ROLES, isAllowedSelfRegisterRole } from '../utils/roles';
import { isSupportedLanguage, normalizeLanguage } from '../i18n/languages';

function assertFirebaseReady() {
  if (!isFirebaseConfigured || !auth || !db) {
    const configError = new Error(
      'Firebase is not configured. Copy .env.example to .env and add your Firebase Web App keys.'
    );
    configError.code = 'app/firebase-not-configured';
    throw configError;
  }
}

export function mapAuthError(error, t = null) {
  const code = error?.code || '';
  const tr = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);
  switch (code) {
    case 'app/firebase-not-configured':
      return tr(
        'errors.firebaseNotConfigured',
        error.message ||
          'Firebase is not configured. Copy .env.example to .env and add your Firebase Web App keys.'
      );
    case 'app/invalid-signup-role':
      return tr(
        'errors.invalidSignupRole',
        'Self-registration is restricted to Farmer, Distributor, or Retailer accounts.'
      );
    case 'app/profile-not-found':
      return tr(
        'errors.profileNotFound',
        'Your account profile or assigned role could not be found in Firestore. Contact an administrator.'
      );
    case 'app/invalid-role':
      return tr(
        'errors.invalidRole',
        'Your account has an unrecognized role. Contact an administrator.'
      );
    case 'app/account-deactivated':
      return tr(
        'errors.accountDeactivated',
        'Your account has been deactivated by an administrator. Contact support for assistance.'
      );
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return tr(
        'errors.invalidCredential',
        'Invalid email address or password. Please verify your credentials and try again.'
      );
    case 'auth/email-already-in-use':
      return tr(
        'errors.emailInUse',
        'An account with this email address already exists. Try signing in instead.'
      );
    case 'auth/invalid-email':
      return tr('errors.invalidEmail', 'Please enter a valid email address.');
    case 'auth/weak-password':
      return tr(
        'errors.weakPassword',
        'Password is too weak. Use at least 8 characters with letters and numbers.'
      );
    case 'auth/too-many-requests':
      return tr(
        'errors.tooManyRequests',
        'Too many attempts detected. Please wait a moment and try again.'
      );
    case 'auth/user-disabled':
      return tr(
        'errors.userDisabled',
        'This account has been disabled. Please contact an administrator.'
      );
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Authentication.';
    case 'auth/network-request-failed':
    case 'unavailable':
      return tr(
        'errors.networkFailed',
        'Network error while connecting to Firebase. Check your internet connection.'
      );
    case 'permission-denied':
      return tr(
        'errors.permissionDenied',
        'Firestore permission denied. Verify your Firestore Security Rules are deployed.'
      );
    default:
      return error?.message || tr('errors.unexpectedAuth', 'An unexpected authentication error occurred.');
  }
}

export async function fetchUserProfile(uid) {
  assertFirebaseReady();
  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data();
}

export async function registerWithEmail({
  fullName,
  email,
  password,
  phone,
  role,
  preferredLanguage = 'en',
}) {
  assertFirebaseReady();

  if (!isAllowedSelfRegisterRole(role)) {
    const roleError = new Error('Invalid registration role.');
    roleError.code = 'app/invalid-signup-role';
    throw roleError;
  }

  const trimmedEmail = email.trim().toLowerCase();
  const trimmedName = fullName.trim();
  const trimmedPhone = phone.trim();
  const safeLang = normalizeLanguage(preferredLanguage);

  const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
  const { user } = userCredential;

  try {
    await updateProfile(user, { displayName: trimmedName });

    const userDocRef = doc(db, 'users', user.uid);
    const profilePayload = {
      uid: user.uid,
      fullName: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
      role,
      accountStatus: 'Active',
      preferredLanguage: safeLang,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userDocRef, profilePayload);

    if (role === 'Retailer') {
      await setDoc(doc(db, 'retailerDirectory', user.uid), {
        uid: user.uid,
        fullName: trimmedName,
        role: 'Retailer',
        updatedAt: serverTimestamp(),
      });
    }

    const savedSnapshot = await getDoc(userDocRef);
    const savedProfile = savedSnapshot.exists()
      ? savedSnapshot.data()
      : { ...profilePayload, createdAt: null, updatedAt: null };

    return { user, profile: savedProfile };
  } catch (err) {
    // Clean up orphaned Auth user if Firestore profile creation fails
    try {
      await user.delete();
    } catch {
      await signOut(auth);
    }
    throw err;
  }
}

export async function loginWithEmail({ email, password }) {
  assertFirebaseReady();

  const trimmedEmail = email.trim().toLowerCase();
  const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
  const { user } = userCredential;

  const profile = await fetchUserProfile(user.uid);
  if (!profile) {
    await signOut(auth);
    const err = new Error('Profile not found.');
    err.code = 'app/profile-not-found';
    throw err;
  }

  if (!ALL_VALID_ROLES.includes(profile.role)) {
    await signOut(auth);
    const err = new Error('Invalid role.');
    err.code = 'app/invalid-role';
    throw err;
  }

  if (profile.accountStatus === 'Deactivated') {
    await signOut(auth);
    const err = new Error('Account deactivated.');
    err.code = 'app/account-deactivated';
    throw err;
  }

  return { user, profile };
}

export async function sendPasswordReset(email) {
  assertFirebaseReady();
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function updateUserPreferredLanguage(uid, languageCode) {
  if (!isFirebaseConfigured || !db || !uid || !isSupportedLanguage(languageCode)) {
    return false;
  }
  await updateDoc(doc(db, 'users', uid), {
    preferredLanguage: languageCode,
    updatedAt: serverTimestamp(),
  });
  return true;
}

export async function logoutFromFirebase() {
  assertFirebaseReady();
  await signOut(auth);
}
