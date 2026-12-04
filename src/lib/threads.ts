import type { UIMessage } from "ai";
import { useSyncExternalStore } from "react";

/** One saved conversation. Lives only in this browser's localStorage. */
export type Thread = {
  id: string;
  title: string;
  updatedAt: number;
  messages: UIMessage[];
};

const STORAGE_KEY = "yzen.threads.v1";
const EMPTY: Thread[] = [];
const TITLE_LENGTH = 48;

let cache: Thread[] | null = null;
const listeners = new Set<() => void>();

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

function read(): Thread[] {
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

/** Drops inline image data so a thread still fits when storage is full. */
function withoutInlineFiles(threads: Thread[]): Thread[] {
  return threads.map((thread) => ({
    ...thread,
    messages: thread.messages.map((message) => ({
      ...message,
      parts: message.parts.filter(
        (part) => !(part.type === "file" && part.url.startsWith("data:")),
      ),
    })),
  }));
}

function write(next: Thread[]): boolean {
  let stored = next;
  let ok = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    stored = withoutInlineFiles(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      ok = false;
    }
  }
  cache = stored;
  for (const listener of listeners) listener();
  return ok;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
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
  return write([thread, ...read().filter((item) => item.id !== id)]);
}

export function deleteThread(id: string): void {
  write(read().filter((thread) => thread.id !== id));
}

/** Thread list for rendering; empty on the server and during hydration. */
export function useThreads(): Thread[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
