// Server-only: OpenRouter chat requests (OpenAI-compatible, same shape as Groq) and its free allowance.

import type { StreamRequest } from "@/lib/gemini.server";
import { toGroqMessages } from "@/lib/groq.server";
import { toQuota, type Quota } from "@/lib/quota";

const BASE_URL = "https://openrouter.ai/api/v1";

/** Opens a streaming chat completion against OpenRouter. Text only, like Groq. */
export function requestOpenRouterStream(options: StreamRequest): Promise<Response> {
  return fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    ...(options.signal ? { signal: options.signal } : {}),
    headers: { "content-type": "application/json", authorization: `Bearer ${options.apiKey}` },
    body: JSON.stringify({
      model: options.model,
      stream: true,
      messages: toGroqMessages(options.messages, options.instructions),
    }),
  });
}

/** Free-model requests left today on this key (shared by every free model), if OpenRouter says. */
export async function fetchOpenRouterFreeQuota(apiKey: string): Promise<Quota | undefined> {
  const response = await fetch(`${BASE_URL}/key`, {
    headers: { authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) {
    console.error("OpenRouter key lookup failed", response.status);
    return undefined;
  }
  const body = (await response.json()) as {
    data?: { free_model_daily_requests?: { remaining?: unknown; limit?: unknown } };
  };
  const free = body.data?.free_model_daily_requests;
  return toQuota(free?.remaining, free?.limit);
}

/** Arabic explanation of a failed OpenRouter call, safe to show to the visitor. */
export function openRouterErrorMessage(status: number, _detail = ""): string {
  if (status === 429) return "انتهت الطلبات المجانية المتاحة اليوم عبر OpenRouter أو النموذج مزدحم. حاول لاحقًا أو اختر نموذجًا آخر.";
  if (status === 401 || status === 403) return "رفض OpenRouter الطلب. تحقّق من صلاحية مفتاح OpenRouter.";
  if (status === 402) return "رصيد OpenRouter لا يكفي لهذا النموذج.";
  if (status === 404) return "النموذج المحدّد غير متاح عبر OpenRouter حاليًا.";
  if (status === 503) return "خدمة OpenRouter مزدحمة حاليًا. حاول بعد لحظات.";
  return "تعذّر الاتصال بـ OpenRouter. حاول مرة أخرى.";
}
