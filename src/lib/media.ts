// Image and video creation, browser side: shared limits, signed-in requests and this session's results.
import { useSyncExternalStore } from "react";

import { loadFirebase } from "@/lib/firebase";

export const MAX_MEDIA_PROMPT_LENGTH = 2000;

export const IMAGE_SIZES = {
  square: "1024x1024",
  landscape: "1536x1024",
  portrait: "1024x1536",
} as const;
export type ImageShape = keyof typeof IMAGE_SIZES;
export type VideoShape = "landscape" | "portrait";

export type MediaItem = {
  id: string;
  kind: "image" | "video";
  prompt: string;
  /** An object URL for showing the result during this visit. */
  url: string;
  blob: Blob;
};

export type MediaKind = MediaItem["kind"];
export type MediaJob = { prompt: string; progress: number | null };
type MediaState = {
  items: readonly MediaItem[];
  jobs: Record<MediaKind, MediaJob | null>;
  errors: Record<MediaKind, string | null>;
};

/** Sends a request that carries the signed-in visitor's proof of sign-in. */
export async function signedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const { auth } = await loadFirebase();
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("سجّل الدخول أولًا لاستخدام إنشاء الصور والفيديو.");
  const response = await fetch(input, {
    ...init,
    headers: { ...init.headers, authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const message = (await response.text().catch(() => "")).trim();
    throw new Error(message && message.length < 300 ? message : "تعذّر تنفيذ الطلب. حاول مرة أخرى.");
  }
  return response;
}

// Results and running jobs stay in memory for this visit only, so moving between pages keeps them.
const INITIAL: MediaState = {
  items: [],
  jobs: { image: null, video: null },
  errors: { image: null, video: null },
};
let state = INITIAL;
const listeners = new Set<() => void>();

function update(patch: Partial<MediaState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

function setJob(kind: MediaKind, job: MediaJob | null) {
  update({ jobs: { ...state.jobs, [kind]: job } });
}

function finish(kind: MediaKind, prompt: string, blob: Blob) {
  const item = { id: crypto.randomUUID(), kind, prompt, blob, url: URL.createObjectURL(blob) };
  update({ items: [item, ...state.items], jobs: { ...state.jobs, [kind]: null } });
}

function fail(kind: MediaKind, error: unknown) {
  const message =
    error instanceof Error && error.message ? error.message : "تعذّر تنفيذ الطلب. حاول مرة أخرى.";
  update({ jobs: { ...state.jobs, [kind]: null }, errors: { ...state.errors, [kind]: message } });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Creates one image; the result or the failure lands in the media state. */
export async function createImageItem(prompt: string, shape: ImageShape): Promise<void> {
  if (state.jobs.image) return;
  update({ jobs: { ...state.jobs, image: { prompt, progress: null } }, errors: { ...state.errors, image: null } });
  try {
    const response = await signedFetch("/api/generate-image", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt, shape }),
    });
    const { image } = (await response.json()) as { image: string };
    finish("image", prompt, await (await fetch(image)).blob());
  } catch (error) {
    fail("image", error);
  }
}

type VideoStatus = { id: string; status: string; progress: number };

/** Creates one video, following its progress until the file is ready. */
export async function createVideoItem(prompt: string, shape: VideoShape): Promise<void> {
  if (state.jobs.video) return;
  update({ jobs: { ...state.jobs, video: { prompt, progress: 0 } }, errors: { ...state.errors, video: null } });
  try {
    const started = await signedFetch("/api/generate-video", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt, shape }),
    });
    let job = (await started.json()) as VideoStatus;
    while (job.status !== "completed") {
      if (job.status === "failed") throw new Error("تعذّر إنشاء الفيديو. جرّب وصفًا مختلفًا.");
      setJob("video", { prompt, progress: job.progress });
      await wait(5000);
      const next = await signedFetch(`/api/generate-video?id=${encodeURIComponent(job.id)}`);
      job = (await next.json()) as VideoStatus;
    }
    setJob("video", { prompt, progress: 100 });
    const file = await signedFetch(`/api/video-file?id=${encodeURIComponent(job.id)}`);
    const blob = await file.blob();
    finish("video", prompt, blob.type ? blob : new Blob([blob], { type: "video/mp4" }));
  } catch (error) {
    fail("video", error);
  }
}

/** Saves a finished result to the visitor's device (share sheet on phones). */
export async function saveMediaItem(item: MediaItem): Promise<void> {
  const filename = item.kind === "image" ? "yzen-image.png" : "yzen-video.mp4";
  const file = new File([item.blob], filename, { type: item.blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = item.url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMediaState(): MediaState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL,
  );
}
