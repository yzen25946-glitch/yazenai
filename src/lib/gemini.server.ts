// Server-only: builds Gemini requests and reads its streamed replies.

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const SYSTEM_PROMPT = [
  "أنت Yzen AI، مساعد ذكي ودود وهادئ الأسلوب.",
  "أجب بالعربية الفصحى الواضحة افتراضيًا، وإذا كتب المستخدم بلغة أخرى فأجب بلغته.",
  "استخدم تنسيق Markdown (عناوين، قوائم، جداول، كتل كود) عندما يجعل الإجابة أوضح.",
  "كن دقيقًا وموجزًا، وإن لم تكن متأكدًا من معلومة فقل ذلك بصراحة.",
].join(" ");

/** The assistant's base prompt plus the visitor's own standing instructions, if any. */
export function buildSystemPrompt(instructions?: string | undefined): string {
  const custom = instructions?.trim();
  if (!custom) return SYSTEM_PROMPT;
  return `${SYSTEM_PROMPT}\n\nتعليمات وتفضيلات المستخدم الدائمة، التزم بها في كل ردودك:\n${custom}`;
}

export type IncomingPart = {
  type: string;
  text?: string | undefined;
  mediaType?: string | undefined;
  url?: string | undefined;
};

export type IncomingMessage = {
  role: "user" | "assistant" | "system";
  parts: IncomingPart[];
};

type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };
type GeminiContent = { role: "user" | "model"; parts: GeminiPart[] };

const DATA_URL = /^data:([^;,]+);base64,(.+)$/;

/** Maps chat messages to Gemini's `contents`, keeping text and inline images only. */
export function toGeminiContents(messages: IncomingMessage[]): GeminiContent[] {
  const contents: GeminiContent[] = [];
  for (const message of messages) {
    if (message.role === "system") continue;
    const parts: GeminiPart[] = [];
    for (const part of message.parts) {
      if (part.type === "text" && part.text && part.text.trim()) {
        parts.push({ text: part.text });
      } else if (part.type === "file" && part.url) {
        const match = DATA_URL.exec(part.url);
        const mimeType = match?.[1];
        const data = match?.[2];
        if (mimeType && data && mimeType.startsWith("image/")) {
          parts.push({ inlineData: { mimeType, data } });
        }
      }
    }
    if (parts.length > 0) {
      contents.push({ role: message.role === "assistant" ? "model" : "user", parts });
    }
  }
  return contents;
}

/** Names the Gemini keys may be stored under, in the order they are tried. */
export const GEMINI_KEY_NAMES = ["GEMINI_API_KEY", "Gemini", "Gemini2"] as const;

/** A busy, over-quota or refused key is worth retrying with the next key. */
export function shouldTryNextKey(status: number): boolean {
  return status === 401 || status === 403 || status === 429 || status === 503;
}

export function resolveGeminiModel(configured: string | undefined): string {
  const model = configured?.trim();
  return model && /^[\w.-]+$/.test(model) ? model : DEFAULT_GEMINI_MODEL;
}

/** What every provider needs to open a streamed reply. */
export type StreamRequest = {
  apiKey: string;
  model: string;
  messages: IncomingMessage[];
  instructions?: string | undefined;
  /** Gemini only: let the model look things up with Google Search. */
  search?: boolean | undefined;
  signal?: AbortSignal;
};

/** A web page the reply drew on. */
export type StreamSource = { url: string; title?: string };
/** One piece of a streamed reply: text, or a source to list under it. */
export type StreamPiece = string | StreamSource;

/** Opens a streaming generation request against the Gemini API. */
export function requestGeminiStream(options: StreamRequest): Promise<Response> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${options.model}:streamGenerateContent?alt=sse`;
  return fetch(url, {
    method: "POST",
    ...(options.signal ? { signal: options.signal } : {}),
    headers: { "content-type": "application/json", "x-goog-api-key": options.apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: buildSystemPrompt(options.instructions) }] },
      contents: toGeminiContents(options.messages),
      ...(options.search ? { tools: [{ google_search: {} }] } : {}),
    }),
  });
}

type GeminiChunk = {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
};

/** The text and Google Search sources carried by one streamed Gemini payload. */
export function geminiPieces(payload: string): StreamPiece[] {
  let chunk: GeminiChunk;
  try {
    chunk = JSON.parse(payload) as GeminiChunk;
  } catch {
    return [];
  }
  const candidate = chunk.candidates?.[0];
  const pieces: StreamPiece[] = [];
  for (const part of candidate?.content?.parts ?? []) {
    if (part.text && !part.thought) pieces.push(part.text);
  }
  for (const { web } of candidate?.groundingMetadata?.groundingChunks ?? []) {
    if (web?.uri && /^https?:\/\//.test(web.uri)) {
      pieces.push(web.title ? { url: web.uri, title: web.title } : { url: web.uri });
    }
  }
  return pieces;
}

/** Yields the `data:` payloads of a server-sent-event stream as they arrive. */
export async function* readSseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload && payload !== "[DONE]") yield payload;
    }
  }
}

/** Yields the text and sources of a Gemini server-sent-event stream as they arrive. */
export async function* readGeminiText(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<StreamPiece> {
  for await (const payload of readSseData(body)) yield* geminiPieces(payload);
}

/** Arabic explanation of a failed Gemini call, safe to show to the visitor. */
export function geminiErrorMessage(status: number, _detail = ""): string {
  if (status === 429) return "تم بلوغ حدّ الاستخدام المسموح لمفتاح Gemini. حاول بعد قليل.";
  if (status === 400 || status === 401 || status === 403) {
    return "رفض Gemini الطلب. تحقّق من صلاحية مفتاح Gemini.";
  }
  if (status === 404) return "نموذج Gemini المحدّد غير متاح لهذا المفتاح.";
  if (status === 503) return "خدمة Gemini مزدحمة حاليًا. حاول بعد لحظات.";
  return "تعذّر الاتصال بـ Gemini. حاول مرة أخرى.";
}
