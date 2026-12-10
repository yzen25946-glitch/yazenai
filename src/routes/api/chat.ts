import { createFileRoute } from "@tanstack/react-router";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { z } from "zod";

import {
  GEMINI_KEY_NAMES,
  geminiErrorMessage,
  readGeminiText,
  requestGeminiStream,
  resolveGeminiModel,
  shouldTryNextKey,
  toGeminiContents,
  type StreamPiece,
  type StreamRequest,
  type StreamSource,
} from "@/lib/gemini.server";
import { groqErrorMessage, readGroqText, requestGroqStream } from "@/lib/groq.server";
import { MAX_INSTRUCTIONS_LENGTH, findChatModel, type ChatProvider } from "@/lib/models";
import { openRouterErrorMessage, requestOpenRouterStream } from "@/lib/openrouter.server";
import { toQuota } from "@/lib/quota";

// How each provider is called, and the secret names its keys may be stored under.
const PROVIDERS: Record<
  ChatProvider,
  {
    name: string;
    keyNames: readonly string[];
    request: (options: StreamRequest) => Promise<Response>;
    read: (body: ReadableStream<Uint8Array>) => AsyncGenerator<StreamPiece>;
    describeError: (status: number, detail?: string) => string;
  }
> = {
  google: {
    name: "Gemini",
    keyNames: GEMINI_KEY_NAMES,
    request: requestGeminiStream,
    read: readGeminiText,
    describeError: geminiErrorMessage,
  },
  groq: {
    name: "Groq",
    keyNames: ["GROQ_API_KEY", "groq"],
    request: requestGroqStream,
    read: readGroqText,
    describeError: groqErrorMessage,
  },
  openrouter: {
    name: "OpenRouter",
    keyNames: ["OPENROUTER_API_KEY"],
    request: requestOpenRouterStream,
    read: readGroqText,
    describeError: openRouterErrorMessage,
  },
};

const SEARCH_REFUSED =
  "بحث Google غير متاح حاليًا ضمن حصة مفتاح Gemini. أوقف زر البحث لتتابع بدونه.";

const MAX_IMAGE_URL_LENGTH = 8_000_000;
const FIRST_BYTE_TIMEOUT_MS = 15_000;

const bodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "system"]),
        parts: z
          .array(
            z.object({
              type: z.string().max(60),
              text: z.string().max(60_000).optional(),
              mediaType: z.string().max(120).optional(),
              url: z.string().max(MAX_IMAGE_URL_LENGTH).optional(),
            }),
          )
          .max(40),
      }),
    )
    .min(1)
    .max(200),
  model: z.string().max(80).optional(),
  instructions: z.string().max(MAX_INSTRUCTIONS_LENGTH).optional(),
  search: z.boolean().optional(),
});

const plain = (message: string, status: number) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// Receives the conversation from the browser and relays it to Gemini, Groq or OpenRouter,
// so the API keys never leave the server.
export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: z.infer<typeof bodySchema>;
        try {
          body = bodySchema.parse(await request.json());
        } catch {
          return plain("الطلب غير صالح.", 400);
        }
        if (toGeminiContents(body.messages).length === 0) {
          return plain("الرسالة فارغة.", 400);
        }

        // Only listed models are accepted; anything else falls back to the default Gemini model.
        // Google Search runs on Gemini only, so a search request always goes there.
        const chosen = findChatModel(body.model);
        const search = body.search === true;
        const providerId: ChatProvider = search ? "google" : (chosen?.provider ?? "google");
        const provider = PROVIDERS[providerId];
        const model =
          chosen?.provider === providerId
            ? chosen.id
            : resolveGeminiModel(process.env["GEMINI_MODEL"]);

        // Every stored key for the provider, tried in order until one answers.
        const apiKeys = [
          ...new Set(provider.keyNames.map((name) => process.env[name]).filter((key) => !!key)),
        ] as string[];
        if (apiKeys.length === 0) {
          return plain(`مفتاح ${provider.name} غير مضبوط على الخادم.`, 500);
        }

        let upstream: Response | undefined;
        for (const apiKey of apiKeys) {
          // A key that does not start answering in time is treated like a busy one.
          const waiting = new AbortController();
          const timer = setTimeout(() => waiting.abort(), FIRST_BYTE_TIMEOUT_MS);
          try {
            upstream = await provider.request({
              apiKey,
              model,
              messages: body.messages,
              instructions: body.instructions,
              search,
              signal: waiting.signal,
            });
          } catch (error) {
            console.error("Model request failed", provider.name, error);
            continue;
          } finally {
            clearTimeout(timer);
          }
          if (upstream.ok || !shouldTryNextKey(upstream.status)) break;
        }
        if (!upstream) return plain(provider.describeError(503), 502);

        const upstreamBody = upstream.body;
        if (!upstream.ok || !upstreamBody) {
          const detail = await upstream.text().catch(() => "");
          console.error("Model error", provider.name, upstream.status, detail.slice(0, 500));
          const message =
            search && upstream.status === 429
              ? SEARCH_REFUSED
              : provider.describeError(upstream.status, detail);
          return plain(message, upstream.status === 429 ? 429 : 502);
        }

        // Groq reports what is left of the model's daily requests with every reply.
        const quota = toQuota(
          upstream.headers.get("x-ratelimit-remaining-requests"),
          upstream.headers.get("x-ratelimit-limit-requests"),
        );
        const headers: Record<string, string> =
          providerId === "groq" && quota
            ? {
                "x-quota-model": model,
                "x-quota-remaining": String(quota.remaining),
                "x-quota-limit": String(quota.limit),
              }
            : {};

        const stream = createUIMessageStream({
          execute: async ({ writer }) => {
            const id = "reply";
            let wroteText = false;
            writer.write({ type: "text-start", id });
            const sources = new Map<string, StreamSource>();
            for await (const piece of provider.read(upstreamBody)) {
              if (typeof piece !== "string") {
                sources.set(piece.url, piece);
                continue;
              }
              wroteText = true;
              writer.write({ type: "text-delta", id, delta: piece });
            }
            if (!wroteText) {
              writer.write({
                type: "text-delta",
                id,
                delta: "لم أتمكن من توليد ردّ على هذه الرسالة. جرّب إعادة صياغتها.",
              });
            }
            writer.write({ type: "text-end", id });
            for (const source of sources.values()) {
              writer.write({ type: "source-url", sourceId: source.url, ...source });
            }
          },
          onError: (error) => {
            console.error("Model stream failed", error);
            return "انقطع الردّ قبل اكتماله. حاول مرة أخرى.";
          },
        });

        return createUIMessageStreamResponse({ stream, headers });
      },
    },
  },
});
