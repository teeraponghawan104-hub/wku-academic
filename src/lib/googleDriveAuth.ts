import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  buildDriveFileUrl,
  buildDriveFolderUrl,
  escapeDriveQueryValue,
  parseDriveApiError,
  sanitizeDriveFolderSegment,
} from './googleDriveHelpers';

export const GOOGLE_DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive'] as const;
export const FIREBASE_AUTH_PROJECT_ID = firebaseConfig.projectId || '';
export const FIREBASE_AUTH_SETTINGS_URL = FIREBASE_AUTH_PROJECT_ID
  ? `https://console.firebase.google.com/project/${FIREBASE_AUTH_PROJECT_ID}/authentication/settings`
  : 'https://console.firebase.google.com/';

export class UnauthorizedDomainAuthError extends Error {
  readonly code = 'auth/unauthorized-domain';
  readonly hostname: string;
  readonly projectId: string;
  readonly settingsUrl: string;

  constructor(hostname: string) {
    const cleanHost = hostname || 'โดเมนนี้';
    super(
      `โดเมน “${cleanHost}” ยังไม่ได้เพิ่มในรายการ Authorized domains ของ Firebase (${FIREBASE_AUTH_PROJECT_ID}) กรุณาเพิ่มโดเมนนี้ก่อนจึงจะเข้าสู่ระบบ Google Drive ได้`,
    );
    this.name = 'UnauthorizedDomainAuthError';
    this.hostname = cleanHost;
    this.projectId = FIREBASE_AUTH_PROJECT_ID;
    this.settingsUrl = FIREBASE_AUTH_SETTINGS_URL;
  }
}

export function isUnauthorizedDomainError(err: unknown): err is UnauthorizedDomainAuthError {
  return err instanceof UnauthorizedDomainAuthError;
}

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

function createGoogleDriveProvider(options?: {
  switchAccount?: boolean;
  loginHint?: string;
}): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of GOOGLE_DRIVE_SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {};
  if (options?.switchAccount || !options?.loginHint) {
    // Open Google account chooser on first sign-in or when explicitly switching accounts
    params.prompt = 'select_account';
  } else {
    // Reuse the remembered account smoothly without asking to pick an account again
    params.login_hint = options.loginHint;
  }
  provider.setCustomParameters(params);
  return provider;
}

export interface GoogleDriveAuthState {
  signedIn: boolean;
  hasLinkedAccount: boolean;
  email: string;
  displayName: string;
  photoURL: string;
  accessToken: string | null;
}

// Strict in-memory token cache (never stored in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedUser: User | null = null;
let authListenerInitialized = false;

type AuthListener = (state: GoogleDriveAuthState) => void;
const listeners = new Set<AuthListener>();

export function getGoogleDriveAuthState(): GoogleDriveAuthState {
  const user = cachedUser || auth.currentUser;
  const hasLinkedAccount = Boolean(user);
  const signedIn = Boolean(user && cachedAccessToken);
  return {
    signedIn,
    hasLinkedAccount,
    email: user?.email || '',
    displayName: user?.displayName || '',
    photoURL: user?.photoURL || '',
    accessToken: signedIn ? cachedAccessToken : null,
  };
}

function notifyListeners(): void {
  const snapshot = getGoogleDriveAuthState();
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function ensureGoogleDriveAuthListener(): void {
  if (authListenerInitialized) return;
  authListenerInitialized = true;

  onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      // Keep the remembered Google account from Firebase Auth persistence across reloads
      cachedUser = user;
      if (!cachedAccessToken && !isSigningIn) {
        cachedAccessToken = null;
      }
    } else {
      cachedUser = null;
      cachedAccessToken = null;
    }
    notifyListeners();
  });
}

export function subscribeGoogleDriveAuth(listener: AuthListener): () => void {
  ensureGoogleDriveAuthListener();
  listeners.add(listener);
  listener(getGoogleDriveAuthState());
  return () => {
    listeners.delete(listener);
  };
}

export async function signInWithGoogleDrive(options?: {
  switchAccount?: boolean;
}): Promise<GoogleDriveAuthState> {
  ensureGoogleDriveAuthListener();
  const currentEmail = (cachedUser || auth.currentUser)?.email || '';
  const shouldSwitch = Boolean(options?.switchAccount) || !currentEmail;

  isSigningIn = true;
  try {
    const provider = createGoogleDriveProvider({
      switchAccount: shouldSwitch,
      loginHint: shouldSwitch ? undefined : currentEmail,
    });
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('ไม่ได้รับสิทธิ์เข้าถึง Google Drive กรุณาลองเข้าสู่ระบบอีกครั้ง');
    }

    cachedUser = result.user;
    cachedAccessToken = credential.accessToken;
    notifyListeners();
    return getGoogleDriveAuthState();
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err && 'code' in err ? String((err as { code?: string }).code) : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('ยกเลิกการเข้าสู่ระบบ Google Drive');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปแล้วกดเข้าสู่ระบบอีกครั้ง');
    }
    const rawMessage = err instanceof Error ? err.message : '';
    if (code === 'auth/unauthorized-domain' || rawMessage.includes('auth/unauthorized-domain')) {
      const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
      throw new UnauthorizedDomainAuthError(hostname);
    }
    throw err instanceof Error
      ? err
      : new Error('ไม่สามารถเข้าสู่ระบบ Google Drive ได้ กรุณาลองใหม่อีกครั้ง');
  } finally {
    isSigningIn = false;
  }
}

export async function ensureGoogleDriveAccessToken(): Promise<string> {
  if (cachedAccessToken) {
    return cachedAccessToken;
  }
  const state = await signInWithGoogleDrive({ switchAccount: false });
  if (!state.accessToken) {
    throw new Error('กรุณาเข้าสู่ระบบ Google Drive ก่อนดำเนินการ');
  }
  return state.accessToken;
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  cachedUser = null;
  try {
    await auth.signOut();
  } finally {
    notifyListeners();
  }
}

export function clearExpiredGoogleDriveToken(): void {
  cachedAccessToken = null;
  notifyListeners();
}

export async function verifyDriveFolderAccess(
  folderId: string,
  accessToken: string,
): Promise<{
  id: string;
  name: string;
  canWrite: boolean;
  webViewLink: string;
}> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
    folderId,
  )}?fields=id,name,mimeType,webViewLink,capabilities(canAddChildren)&supportsAllDrives=true`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (res.status === 401) clearExpiredGoogleDriveToken();
    throw new Error(parseDriveApiError(res.status, text));
  }

  const data = (await res.json()) as {
    id: string;
    name: string;
    mimeType?: string;
    webViewLink?: string;
    capabilities?: { canAddChildren?: boolean };
  };

  if (data.mimeType !== 'application/vnd.google-apps.folder') {
    throw new Error('ลิงก์ที่แนบไว้ไม่ใช่โฟลเดอร์ Google Drive กรุณาวางลิงก์โฟลเดอร์');
  }

  const canWrite = Boolean(data.capabilities?.canAddChildren);
  if (!canWrite) {
    throw new Error(
      `พบโฟลเดอร์ “${data.name}” แต่บัญชี Google นี้ไม่มีสิทธิ์เพิ่มไฟล์ กรุณาแชร์สิทธิ์ “แก้ไขได้ (Editor)” ให้บัญชีนี้ หรือเปลี่ยนไปใช้บัญชีเจ้าของโฟลเดอร์`,
    );
  }

  return {
    id: data.id,
    name: data.name,
    canWrite,
    webViewLink: data.webViewLink || buildDriveFolderUrl(data.id),
  };
}

export async function findOrCreateTeacherSubfolder(
  parentFolderId: string,
  teacherName: string,
  accessToken: string,
): Promise<{ id: string; name: string; webViewLink: string }> {
  const safeFolderName = sanitizeDriveFolderSegment(teacherName, 'ครูผู้ส่งงาน');
  const escapedName = escapeDriveQueryValue(safeFolderName);
  const escapedParent = escapeDriveQueryValue(parentFolderId);
  const query = `mimeType='application/vnd.google-apps.folder' and name='${escapedName}' and '${escapedParent}' in parents and trashed=false`;

  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    query,
  )}&fields=files(id,name,webViewLink)&pageSize=5&includeItemsFromAllDrives=true&supportsAllDrives=true`;

  const searchRes = await fetch(searchUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!searchRes.ok) {
    const text = await searchRes.text().catch(() => '');
    if (searchRes.status === 401) clearExpiredGoogleDriveToken();
    throw new Error(parseDriveApiError(searchRes.status, text));
  }

  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string; webViewLink?: string }>;
  };
  if (searchData.files && searchData.files.length > 0) {
    const existing = searchData.files[0];
    return {
      id: existing.id,
      name: existing.name,
      webViewLink: existing.webViewLink || buildDriveFolderUrl(existing.id),
    };
  }

  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=utf-8',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        name: safeFolderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentFolderId],
      }),
    },
  );

  if (!createRes.ok) {
    const text = await createRes.text().catch(() => '');
    if (createRes.status === 401) clearExpiredGoogleDriveToken();
    throw new Error(parseDriveApiError(createRes.status, text));
  }

  const created = (await createRes.json()) as { id: string; name: string; webViewLink?: string };
  return {
    id: created.id,
    name: created.name,
    webViewLink: created.webViewLink || buildDriveFolderUrl(created.id),
  };
}

export async function uploadBlobToGoogleDriveFolder(params: {
  parentFolderId: string;
  teacherName: string;
  fileName: string;
  fileBlob: Blob;
  mimeType?: string;
  note?: string;
  accessToken: string;
}): Promise<{
  driveFileId: string;
  driveFileUrl: string;
  driveFolderUrl: string;
  folderName: string;
}> {
  const teacherFolder = await findOrCreateTeacherSubfolder(
    params.parentFolderId,
    params.teacherName,
    params.accessToken,
  );

  const safeFileName = sanitizeDriveFolderSegment(params.fileName, 'submission');
  const resolvedMime = params.mimeType || params.fileBlob.type || 'application/octet-stream';
  const metadata: Record<string, unknown> = {
    name: safeFileName,
    parents: [teacherFolder.id],
  };
  if (params.note?.trim()) {
    metadata.description = `หมายเหตุผู้ส่ง: ${params.note.trim().slice(0, 500)}`;
  }

  const boundary = `wku_drive_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const multipartBody = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
        metadata,
      )}\r\n--${boundary}\r\nContent-Type: ${resolvedMime}\r\n\r\n`,
      params.fileBlob,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` },
  );

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
        Accept: 'application/json',
      },
      body: multipartBody,
    },
  );

  if (!uploadRes.ok) {
    const text = await uploadRes.text().catch(() => '');
    if (uploadRes.status === 401) clearExpiredGoogleDriveToken();
    throw new Error(parseDriveApiError(uploadRes.status, text));
  }

  const uploaded = (await uploadRes.json()) as { id: string; name: string; webViewLink?: string };
  return {
    driveFileId: uploaded.id,
    driveFileUrl: uploaded.webViewLink || buildDriveFileUrl(uploaded.id),
    driveFolderUrl: teacherFolder.webViewLink,
    folderName: teacherFolder.name,
  };
}
