import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Firestore,
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const ADMIN_EMAIL = 'stephenkariuki955@gmail.com';

const app = initializeApp(firebaseConfig);

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager()
      })
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = dbInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
  login_hint: ADMIN_EMAIL
});

export function isVerifiedFirebaseAdminUser(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      user.email?.toLowerCase() === ADMIN_EMAIL &&
      user.emailVerified
  );
}

function mapFirebaseAdminAuthError(err: unknown): Error {
  const code = typeof (err as any)?.code === 'string' ? (err as any).code : '';
  const hostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'this domain';

  if (code === 'auth/unauthorized-domain') {
    return new Error(
      `Domain "${hostname}" is not authorized in Firebase Authentication. Add "${hostname}" under Firebase Console → Authentication → Settings → Authorized domains, then try again.`
    );
  }
  if (code === 'auth/popup-blocked') {
    return new Error(
      'Your browser blocked the Google sign-in popup. Allow popups for this site and click Verify Google Admin again.'
    );
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error(
      'The Google verification popup closed before completing sign-in. Allow popups and third-party site data for this domain, then try again.'
    );
  }
  if (code === 'auth/network-request-failed') {
    return new Error('Network error while contacting Google Authentication. Check your connection and retry.');
  }
  if (err instanceof Error && err.message) {
    return err;
  }
  return new Error('Unable to complete Google Admin verification. Please try again.');
}

let pendingAdminPopupPromise: Promise<User> | null = null;

export async function verifyGoogleAdminPopup(): Promise<User> {
  if (isVerifiedFirebaseAdminUser(auth.currentUser) && auth.currentUser) {
    return auth.currentUser;
  }
  if (pendingAdminPopupPromise) {
    return pendingAdminPopupPromise;
  }

  pendingAdminPopupPromise = (async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      if (!isVerifiedFirebaseAdminUser(user)) {
        const signedInEmail = user?.email || 'another account';
        await signOut(auth).catch(() => {});
        throw new Error(
          `Signed in with "${signedInEmail}". Please select "${ADMIN_EMAIL}" in the Google account chooser.`
        );
      }
      return user;
    } catch (err) {
      throw mapFirebaseAdminAuthError(err);
    } finally {
      pendingAdminPopupPromise = null;
    }
  })();

  return pendingAdminPopupPromise;
}

export const FIRESTORE_UPGRADE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

export function isFirestoreQuotaError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : JSON.stringify(error || '');
  const lower = message.toLowerCase();
  return (
    lower.includes('quota exceeded') ||
    lower.includes('quota limit exceeded') ||
    lower.includes('resource-exhausted') ||
    lower.includes('free daily')
  );
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isAutomatedCrawler(): boolean {
  if (typeof navigator === 'undefined') return true;
  if ((navigator as any).webdriver === true) return true;
  const ua = navigator.userAgent || '';
  return /bot|googlebot|google-inspectiontool|adsbot-google|apis-google|mediapartners-google|crawler|spider|bingbot|duckduckbot|yandex|baiduspider|slurp|facebookexternalhit|twitterbot|linkedinbot|whatsapp|lighthouse|pagespeed|headlesschrome|ptst/i.test(
    ua
  );
}

let connectionTested = false;

async function testConnection() {
  if (connectionTested) return;
  connectionTested = true;
  try {
    if (isAutomatedCrawler()) {
      return;
    }
    if (typeof window !== 'undefined' && window.sessionStorage?.getItem('fmc_fb_tested') === '1') {
      return;
    }
    await getDocFromServer(doc(db, 'test', 'connection'));
    if (typeof window !== 'undefined') {
      window.sessionStorage?.setItem('fmc_fb_tested', '1');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    } else if (typeof window !== 'undefined') {
      window.sessionStorage?.setItem('fmc_fb_tested', '1');
    }
  }
}

testConnection();
