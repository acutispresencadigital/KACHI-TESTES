import type { PlanTier } from './types';
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updatePassword,
  updateProfile,
  reauthenticateWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { useState, useEffect } from 'react';

const firebaseConfig = {
  apiKey: "AIzaSyBFai-P98-jeaLnaESLCrHpdGX6TYHsIqY",
  authDomain: "kachi-saas.firebaseapp.com",
  projectId: "kachi-saas",
  storageBucket: "kachi-saas.firebasestorage.app",
  messagingSenderId: "946802860829",
  appId: "1:946802860829:web:32c4fa267def65295df7f4",
  measurementId: "G-PHXSL511LL"
};

const app = initializeApp(firebaseConfig);

/**
 * Firebase App Check — bloqueia chamadas ao Firestore/Auth que não venham do
 * site oficial do KACHI (ex: bots/scripts copiando a apiKey pública e
 * acessando o banco diretamente). Exige uma chave reCAPTCHA v3 criada no
 * Console do Firebase (Build > App Check) e colada na variável de ambiente
 * VITE_RECAPTCHA_SITE_KEY (.env / Vercel). Sem essa chave configurada, o app
 * continua funcionando normalmente — só fica sem essa camada extra.
 */
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
if (recaptchaSiteKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
} else if (import.meta.env.DEV) {
  console.warn('[KACHI] VITE_RECAPTCHA_SITE_KEY não configurada — App Check desativado neste ambiente.');
}

export const auth = getAuth(app);
export const db = getFirestore(app);

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  const loginWithEmail = (email: string, password: string) =>
    signInWithEmailAndPassword(auth, email, password);

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const userRef = doc(db, 'users', cred.user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        name: cred.user.displayName || '',
        email: cred.user.email || '',
        whatsapp: '',
        needsWhatsapp: true,
        plan: 'start',
        trialStart: Date.now(),
        accessGranted: false,
        createdAt: Date.now(),
      });
      // Aguarda o documento estar disponível antes de prosseguir
      await getDoc(userRef);
    }
    return cred;
  };

  const registerWithEmail = async (email: string, password: string, name: string, whatsapp: string = '') => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await setDoc(doc(db, 'users', cred.user.uid), {
      name,
      email,
      whatsapp,
      plan: 'start',
      trialStart: Date.now(),
      accessGranted: false,
      createdAt: Date.now(),
    });
    await sendEmailVerification(cred.user);
    return cred;
  };

  const resetPassword = (email: string) =>
    sendPasswordResetEmail(auth, email);

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!auth.currentUser || !auth.currentUser.email) throw new Error('Not authenticated');
    const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
    await reauthenticateWithCredential(auth.currentUser, credential);
    return updatePassword(auth.currentUser, newPassword);
  };

  const updateDisplayName = async (name: string) => {
    if (!auth.currentUser) throw new Error('Not authenticated');
    await updateProfile(auth.currentUser, { displayName: name });
    await setDoc(doc(db, 'users', auth.currentUser.uid), { name }, { merge: true });
  };

  const logout = () => signOut(auth);

  return { user, loading, loginWithEmail, loginWithGoogle, registerWithEmail, resetPassword, changePassword, updateDisplayName, logout };
}

// ── User profile (Firestore) ─────────────────────────────
export interface UserProfileData {
  name: string;
  email: string;
  whatsapp: string;
  plan: PlanTier;
  username?: string;
  storeName?: string;
  storeDescription?: string;
  storeLogoUrl?: string;
  storeColor?: string;
  storeBanner?: string;
  storeActive?: boolean;
  /**
   * Timestamp (ms) de quando o usuário foi cadastrado — marca o início do
   * período de teste de 30 dias.
   * Definido no momento do cadastro (registerWithEmail) e nunca alterado.
   */
  trialStart?: number;
  /**
   * Quando true, o acesso está liberado manualmente pelo admin (você)
   * via Firebase Console — após o usuário entrar em contato e contribuir.
   * Quando false/ausente e o trial expirou, o app exibe a tela de bloqueio.
   */
  accessGranted?: boolean;
  needsWhatsapp?: boolean;
}

export async function getUserProfile(uid: string): Promise<UserProfileData | null> {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? (snap.data() as UserProfileData) : null;
}

export async function saveUserProfile(uid: string, data: Partial<UserProfileData>) {
  await setDoc(doc(db, 'users', uid), data, { merge: true });
}

/**
 * Busca o userId e o perfil a partir do username público (usado em /loja/:username).
 * Requer leitura pública liberada na coleção 'users' (campo username).
 */
export async function getUserByUsername(username: string): Promise<{ uid: string; profile: UserProfileData } | null> {
  const snap = await getDocs(query(collection(db, 'users'), where('username', '==', username)));
  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  return { uid: docSnap.id, profile: docSnap.data() as UserProfileData };
}
