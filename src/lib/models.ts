// Models the visitor can pick. Client-safe: no keys, only names.

export type ChatProvider = "google" | "openai";

export type ChatModel = {
  id: string;
  label: string;
  provider: ChatProvider;
};

export const PROVIDER_LABELS: Record<ChatProvider, string> = {
  google: "Google Gemini",
  openai: "OpenAI ChatGPT",
};

export const CHAT_MODELS: readonly ChatModel[] = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", provider: "google" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash", provider: "google" },
  { id: "gpt-5.5", label: "GPT-5.5", provider: "openai" },
  { id: "gpt-5.4-mini", label: "GPT-5.4 mini", provider: "openai" },
  { id: "gpt-4o-mini", label: "GPT-4o mini", provider: "openai" },
];

export const DEFAULT_MODEL_ID = "gemini-3.5-flash-lite";
export const MAX_INSTRUCTIONS_LENGTH = 2000;

/** The listed model with this id, or undefined for anything not on the list. */
export function findChatModel(id: unknown): ChatModel | undefined {
  return typeof id === "string" ? CHAT_MODELS.find((model) => model.id === id) : undefined;
}
