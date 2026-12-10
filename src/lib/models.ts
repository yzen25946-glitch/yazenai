// Models the visitor can pick. Client-safe: no keys, only names.

export type ChatProvider = "google" | "groq" | "openrouter";

export type ChatModel = {
  id: string;
  label: string;
  provider: ChatProvider;
};

export const PROVIDER_LABELS: Record<ChatProvider, string> = {
  google: "Google Gemini",
  groq: "نماذج مفتوحة عبر Groq",
  openrouter: "نماذج مجانية عبر OpenRouter",
};

// Only models that answered a real request with the owner's keys are listed.
export const CHAT_MODELS: readonly ChatModel[] = [
  { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen", provider: "google" },
  { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash", provider: "google" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash", provider: "google" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", provider: "google" },
  { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite", provider: "google" },
  { id: "gemini-3-flash-preview", label: "Gemini 3 Flash", provider: "google" },
  { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B", provider: "groq" },
  { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B", provider: "groq" },
  { id: "qwen/qwen3.8-27b", label: "Qwen 3.8 27B", provider: "groq" },
  { id: "allam-2-7b", label: "ALLaM 2 (عربي)", provider: "groq" },
  { id: "nvidia/nemotron-3.5-super-vl:free", label: "NVIDIA Nemotron 3.5 Super", provider: "openrouter" },
  { id: "nvidia/nemotron-3.5-lightning:free", label: "NVIDIA Nemotron 3.5 Lightning", provider: "openrouter" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "NVIDIA Nemotron 3 Ultra", provider: "openrouter" },
];

export const DEFAULT_MODEL_ID = "gemini-3.5-flash-lite";
export const MAX_INSTRUCTIONS_LENGTH = 2000;

/** The listed model with this id, or undefined for anything not on the list. */
export function findChatModel(id: unknown): ChatModel | undefined {
  return typeof id === "string" ? CHAT_MODELS.find((model) => model.id === id) : undefined;
}
