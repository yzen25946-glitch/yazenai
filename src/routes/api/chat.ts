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
import { MAX_INSTRUCTIONS_LENGTH, findChatModel } from "@/lib/models";
import { openaiErrorMessage, readOpenAIText, requestOpenAIStream } from "@/lib/openai.server";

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
  model: z.string().max(80).optional(),
  instructions: z.string().max(MAX_INSTRUCTIONS_LENGTH).optional(),
});

const plain = (message: string, status: number) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// Receives the conversation from the browser and relays it to Gemini or OpenAI,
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
        const chosen = findChatModel(body.model);
        const useOpenAI = chosen?.provider === "openai";
        const keyName = useOpenAI ? "OPENAI_API_KEY" : "GEMINI_API_KEY";
        const describeError = useOpenAI ? openaiErrorMessage : geminiErrorMessage;
        const readText = useOpenAI ? readOpenAIText : readGeminiText;

        const apiKey = process.env[keyName];
        if (!apiKey) {
          return plain(`مفتاح ${keyName} غير مضبوط على الخادم.`, 500);
        }

        const options = {
          apiKey,
          messages: body.messages,
          instructions: body.instructions,
        };
        let upstream: Response;
        try {
          upstream = useOpenAI
            ? await requestOpenAIStream({ ...options, model: chosen.id })
            : await requestGeminiStream({
                ...options,
                model: chosen?.id ?? resolveGeminiModel(process.env["GEMINI_MODEL"]),
              });
        } catch (error) {
          console.error("Model request failed", keyName, error);
          return plain(describeError(0), 502);
        }

        const upstreamBody = upstream.body;
        if (!upstream.ok || !upstreamBody) {
          const detail = await upstream.text().catch(() => "");
          console.error("Model error", keyName, upstream.status, detail.slice(0, 500));
          return plain(describeError(upstream.status, detail), upstream.status === 429 ? 429 : 502);
        }

        const stream = createUIMessageStream({
          execute: async ({ writer }) => {
            const id = "reply";
            let wroteText = false;
            writer.write({ type: "text-start", id });
            for await (const delta of readText(upstreamBody)) {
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
            console.error("Model stream failed", error);
            return "انقطع الردّ قبل اكتماله. حاول مرة أخرى.";
          },
        });

        return createUIMessageStreamResponse({ stream });
      },
    },
  },
});
