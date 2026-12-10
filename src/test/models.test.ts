import { describe, expect, it } from "vitest";

import { buildSystemPrompt, geminiPieces, shouldTryNextKey } from "@/lib/gemini.server";
import { DEFAULT_MODEL_ID, MAX_INSTRUCTIONS_LENGTH, findChatModel } from "@/lib/models";
import { toGroqMessages } from "@/lib/groq.server";
import { normalizePreferences } from "@/lib/preferences";
import { toQuota } from "@/lib/quota";

describe("model choice", () => {
  it("accepts only listed models", () => {
    expect(findChatModel("openai/gpt-oss-120b")?.provider).toBe("groq");
    expect(findChatModel("gemini-3.6-flash")?.provider).toBe("google");
    expect(findChatModel("nvidia/nemotron-3.5-lightning:free")?.provider).toBe("openrouter");
    expect(findChatModel("anthropic/claude-sonnet-5.5")).toBeUndefined();
    expect(findChatModel("gpt-5.5")).toBeUndefined();
    expect(findChatModel("some-other-model")).toBeUndefined();
  });

  it("falls back to the default model and trims over-long instructions", () => {
    const saved = normalizePreferences({
      model: "not-a-model",
      instructions: "x".repeat(MAX_INSTRUCTIONS_LENGTH + 50),
    });
    expect(saved.model).toBe(DEFAULT_MODEL_ID);
    expect(saved.instructions).toHaveLength(MAX_INSTRUCTIONS_LENGTH);
  });
});

describe("custom instructions", () => {
  it("are added to the assistant's prompt for both providers", () => {
    const base = buildSystemPrompt();
    expect(buildSystemPrompt("   ")).toBe(base);
    expect(buildSystemPrompt("احترم صانعك")).toContain("احترم صانعك");

    const messages = toGroqMessages(
      [{ role: "user", parts: [{ type: "text", text: "مرحبا" }] }],
      "احترم صانعك",
    );
    expect(messages[0]).toMatchObject({ role: "system" });
    expect(messages[0]?.content).toContain("احترم صانعك");
    expect(messages[1]).toEqual({ role: "user", content: "مرحبا" });
  });
});

describe("Gemini keys", () => {
  it("moves to the next key when one is busy, over quota or refused", () => {
    for (const status of [401, 403, 429, 503]) expect(shouldTryNextKey(status)).toBe(true);
    for (const status of [200, 400, 404]) expect(shouldTryNextKey(status)).toBe(false);
  });
});

describe("remaining allowance", () => {
  it("is reported only when the provider gives whole remaining and limit numbers", () => {
    expect(toQuota("999", "1000")).toEqual({ remaining: 999, limit: 1000 });
    expect(toQuota(50, 50)).toEqual({ remaining: 50, limit: 50 });
    expect(toQuota(null, "1000")).toBeUndefined();
    expect(toQuota("abc", "1000")).toBeUndefined();
    expect(toQuota("-1", "1000")).toBeUndefined();
  });
});

describe("Google search", () => {
  it("is off unless the visitor turned it on", () => {
    expect(normalizePreferences({}).search).toBe(false);
    expect(normalizePreferences({ search: true }).search).toBe(true);
  });

  it("lists the web pages a searched reply drew on", () => {
    const payload = JSON.stringify({
      candidates: [
        {
          content: { parts: [{ text: "الجواب" }, { text: "تفكير", thought: true }] },
          groundingMetadata: {
            groundingChunks: [
              { web: { uri: "https://example.com/a", title: "مصدر" } },
              { web: { uri: "javascript:alert(1)" } },
            ],
          },
        },
      ],
    });
    expect(geminiPieces(payload)).toEqual(["الجواب", { url: "https://example.com/a", title: "مصدر" }]);
    expect(geminiPieces("not json")).toEqual([]);
  });
});
