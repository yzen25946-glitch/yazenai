// Whether the visitor closed the side menu on wide screens, remembered in this browser.
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "yzen.sidebar.closed";
let closed: boolean | null = null;
const listeners = new Set<() => void>();

function read(): boolean {
  if (closed === null) {
    try {
      closed = window.localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      closed = false;
    }
  }
  return closed;
}

export function setSidebarClosed(next: boolean) {
  closed = next;
  for (const listener of listeners) listener();
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    // The choice still holds for this visit.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSidebarClosed(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
