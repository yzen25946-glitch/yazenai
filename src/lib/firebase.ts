// Firebase web configuration. These values identify the Firebase project and are
// meant to ship in browser code; access is protected by Firebase Auth and Firestore rules.
export const firebaseConfig = {
  apiKey: "AIzaSyAwxKiHazKa04r7sAVwXWwgCQ-MELVZ6eQ",
  authDomain: "novastream-87822.firebaseapp.com",
  projectId: "novastream-87822",
  storageBucket: "novastream-87822.firebasestorage.app",
  messagingSenderId: "71221844941",
  appId: "1:71221844941:web:b330288e4f523127920284",
  measurementId: "G-BQ5JM2JESH",
};

async function init() {
  const [appApi, authApi, fs] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
    import("firebase/firestore"),
  ]);
  const app = appApi.getApps()[0] ?? appApi.initializeApp(firebaseConfig);
  return { auth: authApi.getAuth(app), db: fs.getFirestore(app), authApi, fs };
}

export type Firebase = Awaited<ReturnType<typeof init>>;

let loading: Promise<Firebase> | null = null;

/** Loads Firebase on demand, in the browser only, so it stays out of server rendering. */
export function loadFirebase(): Promise<Firebase> {
  loading ??= init();
  return loading;
}
