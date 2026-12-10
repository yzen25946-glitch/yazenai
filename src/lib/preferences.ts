import { useSyncExternalStore } from "react";

import { DEFAULT_MODEL_ID, MAX_INSTRUCTIONS_LENGTH, findChatModel } from "@/lib/models";

/** The visitor's standing choices, kept in this browser: model and custom instructions. */
export type Preferences = {
  model: string;
  instructions: string;
  /** Ask Google Search for fresh information before answering. */
  search: boolean;
};

const STORAGE_KEY = "yzen.preferences.v1";
const DEFAULTS: Preferences = { model: DEFAULT_MODEL_ID, instructions: "", search: false };

let cache: Preferences | null = null;
const listeners = new Set<() => void>();

/** Keeps only a listed model and instructions within the length limit. */
export function normalizePreferences(value: unknown): Preferences {
  const raw = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const instructions = raw["instructions"];
  return {
    model: findChatModel(raw["model"])?.id ?? DEFAULT_MODEL_ID,
    instructions:
      typeof instructions === "string" ? instructions.slice(0, MAX_INSTRUCTIONS_LENGTH) : "",
    search: raw["search"] === true,
  };
}

export function getPreferences(): Preferences {
  if (typeof window === "undefined") return DEFAULTS;
  if (cache) return cache;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    cache = stored ? normalizePreferences(JSON.parse(stored)) : DEFAULTS;
  } catch {
    cache = DEFAULTS;
  }
  return cache;
}

/** Saves the changed fields; false when the browser refused to store them. */
export function savePreferences(patch: Partial<Preferences>): boolean {
  cache = normalizePreferences({ ...getPreferences(), ...patch });
  for (const listener of listeners) listener();
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
    return true;
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, getPreferences, () => DEFAULTS);
}
