import { describe, expect, it } from "vitest";

import { buildSystemPrompt } from "@/lib/gemini.server";
import { DEFAULT_MODEL_ID, MAX_INSTRUCTIONS_LENGTH, findChatModel } from "@/lib/models";
import { toOpenAIMessages } from "@/lib/openai.server";
import { normalizePreferences } from "@/lib/preferences";

describe("model choice", () => {
  it("accepts only listed models", () => {
    expect(findChatModel("gpt-5.5")?.provider).toBe("openai");
    expect(findChatModel("gemini-3.5-flash")?.provider).toBe("google");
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

    const messages = toOpenAIMessages(
      [{ role: "user", parts: [{ type: "text", text: "مرحبا" }] }],
      "احترم صانعك",
    );
    expect(messages[0]).toMatchObject({ role: "system" });
    expect(messages[0]?.content).toContain("احترم صانعك");
    expect(messages[1]).toEqual({ role: "user", content: [{ type: "text", text: "مرحبا" }] });
  });
});
