import { initializeApp, getApps, getApp, FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  Auth,
  User,
} from 'firebase/auth';

export const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

const configModules = import.meta.glob<Record<string, string>>(
  '/firebase-applet-config.json',
  { eager: true, import: 'default' }
);

function resolveFirebaseConfig(): FirebaseOptions | null {
  const fileConfig = configModules['/firebase-applet-config.json'];
  if (fileConfig && fileConfig.apiKey && fileConfig.projectId) {
    return {
      apiKey: fileConfig.apiKey,
      authDomain: fileConfig.authDomain,
      projectId: fileConfig.projectId,
      storageBucket: fileConfig.storageBucket,
      messagingSenderId: fileConfig.messagingSenderId,
      appId: fileConfig.appId,
    };
  }

  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  if (envApiKey && envProjectId) {
    return {
      apiKey: envApiKey,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: envProjectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };
  }

  return null;
}

const resolvedConfig = resolveFirebaseConfig();
const auth: Auth | null = resolvedConfig
  ? getAuth(getApps().length > 0 ? getApp() : initializeApp(resolvedConfig))
  : null;

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

let isSigningIn = false;
// In-memory cache ONLY (never stored in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

export const isGmailAuthConfigured = (): boolean => Boolean(auth);

export const initGmailAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  if (!auth) {
    onAuthFailure?.();
    return () => {};
  }
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) {
        cachedAccessToken = null;
      }
      onAuthFailure?.();
    }
  });
};

export const getCurrentGoogleUser = (): User | null => auth?.currentUser ?? null;

export const getGmailAccessToken = (): string | null => cachedAccessToken;

export const clearCachedGmailToken = () => {
  cachedAccessToken = null;
};

export const signInWithGoogleForGmail = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  if (!auth) {
    throw new Error(
      'Konfigurasi Google Sign-In/Gmail belum tersedia. Tambahkan firebase-applet-config.json atau variabel VITE_FIREBASE_*.'
    );
  }
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Tidak dapat memperoleh akses Gmail dari Google Sign-In.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const signOutGoogleForGmail = async () => {
  cachedAccessToken = null;
  if (auth) {
    await auth.signOut();
  }
};

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function toBase64Url(str: string): string {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeHeader(value: string): string {
  // Encode non-ASCII characters safely using RFC 2047 UTF-8 Base64
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${utf8ToBase64(value)}?=`;
}

export interface SendGmailPayload {
  to: string;
  cc?: string;
  subject: string;
  htmlBody: string;
  textBody: string;
}

export async function sendEmailViaGmail(payload: SendGmailPayload): Promise<{
  messageId: string;
  senderEmail?: string;
}> {
  const token = cachedAccessToken;
  if (!token) {
    const err = new Error('AUTH_REQUIRED');
    throw err;
  }

  const boundary = `workhub_boundary_${Date.now()}`;
  const headers = [
    `To: ${payload.to.trim()}`,
    ...(payload.cc?.trim() ? [`Cc: ${payload.cc.trim()}`] : []),
    `Subject: ${encodeMimeHeader(payload.subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  const mimeMessage = [
    ...headers,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    utf8ToBase64(payload.textBody),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    utf8ToBase64(payload.htmlBody),
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const raw = toBase64Url(mimeMessage);

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const message =
      errBody?.error?.message || `Gagal mengirim email (HTTP ${res.status}).`;
    throw new Error(message);
  }

  const data = await res.json();
  return {
    messageId: data.id || '',
    senderEmail: auth?.currentUser?.email || undefined,
  };
}
