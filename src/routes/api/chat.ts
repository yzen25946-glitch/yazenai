import { createFileRoute } from "@tanstack/react-router";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { z } from "zod";

import {
  geminiErrorMessage,
  readGeminiText,
  requestGeminiStream,
  resolveGeminiModel,
  toGeminiContents,
} from "@/lib/gemini.server";

const MAX_IMAGE_URL_LENGTH = 8_000_000;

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
});

const plain = (message: string, status: number) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// Receives the conversation from the browser and relays it to Gemini,
// so the API key never leaves the server.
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

        const apiKey = process.env["GEMINI_API_KEY"];
        if (!apiKey) {
          return plain("مفتاح GEMINI_API_KEY غير مضبوط على الخادم.", 500);
        }

        let upstream: Response;
        try {
          upstream = await requestGeminiStream({
            apiKey,
            model: resolveGeminiModel(process.env["GEMINI_MODEL"]),
            messages: body.messages,
          });
        } catch (error) {
          console.error("Gemini request failed", error);
          return plain(geminiErrorMessage(0), 502);
        }

        const upstreamBody = upstream.body;
        if (!upstream.ok || !upstreamBody) {
          const detail = await upstream.text().catch(() => "");
          console.error("Gemini error", upstream.status, detail.slice(0, 500));
          return plain(geminiErrorMessage(upstream.status), upstream.status === 429 ? 429 : 502);
        }

        const stream = createUIMessageStream({
          execute: async ({ writer }) => {
            const id = "reply";
            let wroteText = false;
            writer.write({ type: "text-start", id });
            for await (const delta of readGeminiText(upstreamBody)) {
              wroteText = true;
              writer.write({ type: "text-delta", id, delta });
            }
            if (!wroteText) {
              writer.write({
                type: "text-delta",
                id,
                delta: "لم أتمكن من توليد ردّ على هذه الرسالة. جرّب إعادة صياغتها.",
              });
            }
            writer.write({ type: "text-end", id });
          },
          onError: (error) => {
            console.error("Gemini stream failed", error);
            return "انقطع الردّ قبل اكتماله. حاول مرة أخرى.";
          },
        });

        return createUIMessageStreamResponse({ stream });
      },
    },
  },
});
