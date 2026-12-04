import type { UIMessage } from "ai";
import { useSyncExternalStore } from "react";

import { getAuthState, onAuthChange } from "@/lib/auth";
import { loadFirebase, type Firebase } from "@/lib/firebase";

/**
 * One saved conversation. Guests keep them in this browser's localStorage;
 * signed-in visitors keep them in Firestore under users/{uid}/threads/{id}.
 */
export type Thread = {
  id: string;
  title: string;
  updatedAt: number;
  messages: UIMessage[];
};

const STORAGE_KEY = "yzen.threads.v1";
const EMPTY: Thread[] = [];
const TITLE_LENGTH = 48;
/** Firestore documents are capped at 1 MiB; stay well under it. */
const MAX_CLOUD_BYTES = 900_000;
const MAX_BATCH = 400;

type CloudSession = {
  uid: string;
  /** null until the first snapshot arrives. */
  threads: Thread[] | null;
  firebase: Firebase | null;
  failed: boolean;
  stop: () => void;
};

let cache: Thread[] | null = null;
let cloud: CloudSession | null = null;
let started = false;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function isThread(value: unknown): value is Thread {
  if (typeof value !== "object" || value === null) return false;
  const t = value as Record<string, unknown>;
  return (
    typeof t["id"] === "string" &&
    typeof t["title"] === "string" &&
    typeof t["updatedAt"] === "number" &&
    Array.isArray(t["messages"])
  );
}

function readLocal(): Thread[] {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? parsed.filter(isThread) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function read(): Thread[] {
  const status = getAuthState().status;
  if (status === "loading") return EMPTY;
  if (status === "user") return cloud?.threads ?? EMPTY;
  return readLocal();
}

/** True once we know whose history to show and it has loaded. */
function isReady(): boolean {
  const status = getAuthState().status;
  if (status === "loading") return false;
  if (status === "user") return cloud?.threads != null;
  return true;
}

function withoutInlineFiles(messages: UIMessage[]): UIMessage[] {
  return messages.map((message) => ({
    ...message,
    parts: message.parts.filter((part) => !(part.type === "file" && part.url.startsWith("data:"))),
  }));
}

function writeLocal(next: Thread[]): boolean {
  let stored = next;
  let ok = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Drop inline image data so the threads still fit when storage is full.
    stored = next.map((thread) => ({ ...thread, messages: withoutInlineFiles(thread.messages) }));
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      ok = false;
    }
  }
  cache = stored;
  notify();
  return ok;
}

/** Firestore shape of a thread; null when it is too large to store. */
function toCloudDoc(thread: Thread) {
  // Inline images never go to the cloud: they would exceed the document limit.
  const messagesJson = JSON.stringify(withoutInlineFiles(thread.messages));
  if (new Blob([messagesJson]).size > MAX_CLOUD_BYTES) return null;
  return { title: thread.title, updatedAt: thread.updatedAt, messagesJson };
}

function fromCloudDoc(id: string, data: Record<string, unknown>): Thread | null {
  try {
    const messages: unknown = JSON.parse(String(data["messagesJson"] ?? "[]"));
    const thread = { id, title: data["title"], updatedAt: data["updatedAt"], messages };
    return isThread(thread) ? thread : null;
  } catch {
    return null;
  }
}

async function startCloud(session: CloudSession) {
  try {
    const firebase = await loadFirebase();
    if (cloud !== session) return;
    session.firebase = firebase;
    const { db, fs } = firebase;
    const threadsRef = fs.collection(db, "users", session.uid, "threads");

    // Move the chats made as a guest on this device into the account.
    const guestThreads = readLocal();
    if (guestThreads.length > 0) {
      const batch = fs.writeBatch(db);
      for (const thread of guestThreads.slice(0, MAX_BATCH)) {
        const data = toCloudDoc(thread);
        if (data) batch.set(fs.doc(threadsRef, thread.id), data);
      }
      batch
        .commit()
        .then(() => {
          window.localStorage.removeItem(STORAGE_KEY);
          cache = null;
        })
        .catch((error: unknown) => console.error("Moving guest chats failed", error));
    }

    const stop = fs.onSnapshot(
      fs.query(threadsRef, fs.orderBy("updatedAt", "desc")),
      (snapshot) => {
        if (cloud !== session) return;
        session.threads = snapshot.docs
          .map((item) => fromCloudDoc(item.id, item.data()))
          .filter((thread): thread is Thread => thread !== null);
        session.failed = false;
        notify();
      },
      (error) => {
        console.error("Loading saved chats failed", error);
        if (cloud !== session) return;
        session.threads ??= [];
        session.failed = true;
        notify();
      },
    );
    if (cloud === session) session.stop = stop;
    else stop();
  } catch (error) {
    console.error("Loading saved chats failed", error);
    if (cloud !== session) return;
    session.threads ??= [];
    session.failed = true;
    notify();
  }
}

function syncWithAuth() {
  const auth = getAuthState();
  const uid = auth.status === "user" ? auth.user.uid : null;
  if (cloud && cloud.uid !== uid) {
    cloud.stop();
    cloud = null;
  }
  if (uid && !cloud) {
    const session: CloudSession = {
      uid,
      threads: null,
      firebase: null,
      failed: false,
      stop: () => {},
    };
    cloud = session;
    void startCloud(session);
  }
  notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) {
    started = true;
    onAuthChange(syncWithAuth);
    syncWithAuth();
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function titleFromMessages(messages: UIMessage[]): string {
  for (const message of messages) {
    if (message.role !== "user") continue;
    const text = message.parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (text) {
      return text.length > TITLE_LENGTH ? `${text.slice(0, TITLE_LENGTH)}…` : text;
    }
    return "صورة مرفقة";
  }
  return "محادثة جديدة";
}

export function getThread(id: string): Thread | undefined {
  return read().find((thread) => thread.id === id);
}

/** Saves a thread's messages and moves it to the top of the history. */
export function saveThread(id: string, messages: UIMessage[]): boolean {
  const thread: Thread = {
    id,
    title: titleFromMessages(messages),
    updatedAt: Date.now(),
    messages,
  };
  if (getAuthState().status !== "user") {
    return writeLocal([thread, ...readLocal().filter((item) => item.id !== id)]);
  }
  const firebase = cloud?.firebase;
  const data = toCloudDoc(thread);
  if (!cloud || !firebase || !data) return false;
  const { db, fs } = firebase;
  // The live listener updates the list right away, before the server confirms.
  fs.setDoc(fs.doc(db, "users", cloud.uid, "threads", id), data).catch((error: unknown) =>
    console.error("Saving chat failed", error),
  );
  return true;
}

export function deleteThread(id: string): void {
  if (getAuthState().status !== "user") {
    writeLocal(readLocal().filter((thread) => thread.id !== id));
    return;
  }
  const firebase = cloud?.firebase;
  if (!cloud || !firebase) return;
  const { db, fs } = firebase;
  fs.deleteDoc(fs.doc(db, "users", cloud.uid, "threads", id)).catch((error: unknown) =>
    console.error("Deleting chat failed", error),
  );
}

/** Thread list for rendering; empty on the server and during hydration. */
export function useThreads(): Thread[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** False while the visitor's history (browser or account) is still loading. */
export function useThreadsReady(): boolean {
  return useSyncExternalStore(subscribe, isReady, () => false);
}

/** True when the signed-in visitor's saved chats could not be reached. */
export function useThreadsSyncFailed(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => cloud?.failed ?? false,
    () => false,
  );
}
