import { useSyncExternalStore } from "react";

import { loadFirebase } from "@/lib/firebase";

export type AuthUser = {
  uid: string;
  name: string | null;
  email: string | null;
  photoURL: string | null;
};

export type AuthState =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "user"; user: AuthUser };

const LOADING: AuthState = { status: "loading" };
const GUEST: AuthState = { status: "guest" };

let state: AuthState = LOADING;
let started = false;
const listeners = new Set<() => void>();

function set(next: AuthState) {
  state = next;
  for (const listener of listeners) listener();
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  loadFirebase()
    .then(({ auth, authApi }) => {
      authApi.onAuthStateChanged(auth, (user) => {
        set(
          user
            ? {
                status: "user",
                user: {
                  uid: user.uid,
                  name: user.displayName,
                  email: user.email,
                  photoURL: user.photoURL,
                },
              }
            : GUEST,
        );
      });
    })
    .catch((error: unknown) => {
      // Firebase could not load (offline, blocked): the app keeps working as a guest.
      console.error("Firebase failed to load", error);
      set(GUEST);
    });
}

export function onAuthChange(listener: () => void): () => void {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

export function getAuthState(): AuthState {
  return state;
}

export function useAuth(): AuthState {
  return useSyncExternalStore(onAuthChange, getAuthState, () => LOADING);
}

export async function signInWithGoogle(): Promise<void> {
  const { auth, authApi } = await loadFirebase();
  const provider = new authApi.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await authApi.signInWithPopup(auth, provider);
}

export async function signOutUser(): Promise<void> {
  const { auth, authApi } = await loadFirebase();
  await authApi.signOut(auth);
}

/** Arabic message for a failed sign-in; null when the visitor simply closed the window. */
export function signInErrorMessage(error: unknown): string | null {
  const code =
    typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return null;
    case "auth/popup-blocked":
      return "منع المتصفح نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة ثم حاول مجددًا.";
    case "auth/unauthorized-domain":
      return `هذا الموقع غير مصرّح له بعد. أضف النطاق ${window.location.hostname} في Firebase ضمن Authentication ← Settings ← Authorized domains.`;
    case "auth/operation-not-allowed":
      return "تسجيل الدخول عبر Google غير مفعّل في مشروع Firebase.";
    case "auth/network-request-failed":
      return "تعذّر الاتصال. تحقّق من الإنترنت ثم حاول مجددًا.";
    default:
      return "تعذّر تسجيل الدخول. حاول مرة أخرى.";
  }
}
