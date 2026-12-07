// Server-only: builds Groq chat requests and reads their streamed replies.

import { buildSystemPrompt, readSseData, type IncomingMessage } from "@/lib/gemini.server";

type GroqMessage = { role: "system" | "assistant" | "user"; content: string };

/** Maps chat messages to Groq's `messages`. Its chat models read text only, so images are dropped. */
export function toGroqMessages(
  messages: IncomingMessage[],
  instructions?: string | undefined,
): GroqMessage[] {
  const result: GroqMessage[] = [{ role: "system", content: buildSystemPrompt(instructions) }];
  for (const message of messages) {
    if (message.role === "system") continue;
    const text = message.parts
      .map((part) => (part.type === "text" && part.text ? part.text : ""))
      .join("")
      .trim();
    if (text) result.push({ role: message.role, content: text });
  }
  return result;
}

/** Opens a streaming chat completion against Groq's OpenAI-compatible API. */
export function requestGroqStream(options: {
  apiKey: string;
  model: string;
  messages: IncomingMessage[];
  instructions?: string | undefined;
  signal?: AbortSignal;
}): Promise<Response> {
  return fetch("https://api.groq.com/openai/v1/chat/completions", {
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

type GroqChunk = { choices?: { delta?: { content?: string | null } }[] };

/** Yields the text pieces of a Groq server-sent-event stream as they arrive. */
export async function* readGroqText(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  for await (const payload of readSseData(body)) {
    let chunk: GroqChunk;
    try {
      chunk = JSON.parse(payload) as GroqChunk;
    } catch {
      continue;
    }
    const text = chunk.choices?.[0]?.delta?.content;
    if (text) yield text;
  }
}

/** Arabic explanation of a failed Groq call, safe to show to the visitor. */
export function groqErrorMessage(status: number, _detail = ""): string {
  if (status === 429) return "تم بلوغ حدّ الاستخدام المسموح لمفتاح Groq. حاول بعد قليل.";
  if (status === 401 || status === 403) return "رفض Groq الطلب. تحقّق من صلاحية مفتاح Groq.";
  if (status === 404) return "النموذج المحدّد غير متاح لمفتاح Groq.";
  if (status === 413) return "المحادثة أطول مما يتحمّله هذا النموذج. ابدأ محادثة جديدة أو اختر نموذجًا آخر.";
  if (status === 503) return "خدمة Groq مزدحمة حاليًا. حاول بعد لحظات.";
  return "تعذّر الاتصال بـ Groq. حاول مرة أخرى.";
}
