// Server-only: builds OpenAI chat requests and reads their streamed replies.

import { buildSystemPrompt, readSseData, type IncomingMessage } from "@/lib/gemini.server";

type OpenAIContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
type OpenAIMessage =
  | { role: "system" | "assistant"; content: string }
  | { role: "user"; content: OpenAIContentPart[] };

const IMAGE_DATA_URL = /^data:image\/[^;,]+;base64,/;

/** Maps chat messages to OpenAI's `messages`, keeping text and inline images only. */
export function toOpenAIMessages(
  messages: IncomingMessage[],
  instructions?: string | undefined,
): OpenAIMessage[] {
  const result: OpenAIMessage[] = [{ role: "system", content: buildSystemPrompt(instructions) }];
  for (const message of messages) {
    if (message.role === "system") continue;
    const parts: OpenAIContentPart[] = [];
    for (const part of message.parts) {
      if (part.type === "text" && part.text && part.text.trim()) {
        parts.push({ type: "text", text: part.text });
      } else if (part.type === "file" && part.url && IMAGE_DATA_URL.test(part.url)) {
        parts.push({ type: "image_url", image_url: { url: part.url } });
      }
    }
    if (parts.length === 0) continue;
    if (message.role === "assistant") {
      const text = parts.map((part) => (part.type === "text" ? part.text : "")).join("");
      if (text) result.push({ role: "assistant", content: text });
    } else {
      result.push({ role: "user", content: parts });
    }
  }
  return result;
}

/** Opens a streaming chat completion against the OpenAI API. */
export function requestOpenAIStream(options: {
  apiKey: string;
  model: string;
  messages: IncomingMessage[];
  instructions?: string | undefined;
}): Promise<Response> {
  return fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${options.apiKey}` },
    body: JSON.stringify({
      model: options.model,
      stream: true,
      messages: toOpenAIMessages(options.messages, options.instructions),
    }),
  });
}

type OpenAIChunk = { choices?: { delta?: { content?: string | null } }[] };

/** Yields the text pieces of an OpenAI server-sent-event stream as they arrive. */
export async function* readOpenAIText(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  for await (const payload of readSseData(body)) {
    let chunk: OpenAIChunk;
    try {
      chunk = JSON.parse(payload) as OpenAIChunk;
    } catch {
      continue;
    }
    const text = chunk.choices?.[0]?.delta?.content;
    if (text) yield text;
  }
}

/** Arabic explanation of a failed OpenAI call, safe to show to the visitor. */
export function openaiErrorMessage(status: number, detail = ""): string {
  if (/credit_balance_exhausted|insufficient_quota|billing/i.test(detail)) {
    return "رصيد حساب OpenAI المرتبط بالمفتاح منتهٍ. اشحن الرصيد في platform.openai.com أو اختر نموذج Gemini.";
  }
  if (status === 429) return "تم بلوغ حدّ الاستخدام المسموح لمفتاح OpenAI. حاول بعد قليل.";
  if (status === 401 || status === 403) {
    return "رفض OpenAI الطلب. تحقّق من صلاحية مفتاح OPENAI_API_KEY.";
  }
  if (status === 404) return "نموذج ChatGPT المحدّد غير متاح لهذا المفتاح.";
  if (status === 503) return "خدمة OpenAI مزدحمة حاليًا. حاول بعد لحظات.";
  return "تعذّر الاتصال بـ OpenAI. حاول مرة أخرى.";
}
