// Server-only: image and video generation through the Lovable AI Gateway.
import {
  GatewayError,
  downloadVideo,
  generateImage,
  generateVideo,
  getVideo,
} from "@lovable.dev/ai-gateway";

import { IMAGE_SIZES, type ImageShape, type VideoShape } from "@/lib/media";

const IMAGE_MODEL = "openai/gpt-image-2.5-sunburst";
const VIDEO_MODEL = "google/gemini-omni-1.2-flash";
const VIDEO_DURATION = "5s";

export const SIGN_IN_REQUIRED = "سجّل الدخول أولًا لاستخدام إنشاء الصور والفيديو.";

/** A PNG data URL for the described image. */
export async function createImage(prompt: string, shape: ImageShape): Promise<string> {
  const result = await generateImage({
    model: IMAGE_MODEL,
    prompt,
    size: IMAGE_SIZES[shape],
    n: 1,
    output_format: "png",
  });
  const encoded = result.data?.[0]?.b64_json;
  if (!encoded) throw new Error("Image response held no image data");
  return `data:image/png;base64,${encoded}`;
}

export type VideoStatus = {
  id: string;
  status: "queued" | "in_progress" | "completed" | "failed";
  progress: number;
};

function toVideoStatus(job: unknown): VideoStatus {
  const raw = typeof job === "object" && job !== null ? (job as Record<string, unknown>) : {};
  const id = raw["id"];
  const status = raw["status"];
  const progress = raw["progress"];
  if (typeof id !== "string") throw new Error("Video job response held no id");
  return {
    id,
    status:
      status === "completed" || status === "failed" || status === "in_progress"
        ? status
        : "queued",
    progress: typeof progress === "number" ? Math.max(0, Math.min(100, progress)) : 0,
  };
}

/** Starts a video job and returns its id and first status. */
export async function startVideo(prompt: string, shape: VideoShape): Promise<VideoStatus> {
  const job = await generateVideo({
    model: VIDEO_MODEL,
    input: prompt,
    response_format: {
      type: "video",
      duration: VIDEO_DURATION,
      resolution: "720p",
      aspect_ratio: shape === "portrait" ? "9:16" : "16:9",
    },
  });
  return toVideoStatus(job);
}

export async function readVideoStatus(id: string): Promise<VideoStatus> {
  return toVideoStatus(await getVideo(id));
}

/** The finished video's bytes as a response the browser can read. */
export async function readVideoFile(id: string): Promise<Response> {
  const file = await downloadVideo(id);
  return file.toResponse({ headers: { "cache-control": "private, no-store" } });
}

/** Arabic explanation of a failed generation, safe to show, with the status to answer with. */
export function mediaError(error: unknown, what: "الصورة" | "الفيديو"): Response {
  let status = 502;
  let message = `تعذّر إنشاء ${what}. حاول مرة أخرى.`;
  if (error instanceof GatewayError) {
    console.error("Media generation failed", JSON.stringify(error.toJSON()));
    if (error.code === "payment_required") {
      status = 402;
      message = "رصيد الذكاء الاصطناعي في Lovable منتهٍ. اشحن الرصيد ثم حاول مجددًا.";
    } else if (error.code === "rate_limited") {
      status = 429;
      message = "هناك طلب آخر قيد التنفيذ أو تم بلوغ حدّ الاستخدام. حاول بعد قليل.";
    } else if (error.code === "request_rejected") {
      status = 400;
      message = "رُفض هذا الوصف. جرّب صياغة مختلفة.";
    } else if (error.code === "permission_denied") {
      status = 403;
      message = `إنشاء ${what} غير متاح حاليًا لهذا المشروع.`;
    }
  } else {
    console.error("Media generation failed", error);
  }
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
