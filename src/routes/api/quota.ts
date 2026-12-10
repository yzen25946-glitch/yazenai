import { createFileRoute } from "@tanstack/react-router";

import { fetchOpenRouterFreeQuota } from "@/lib/openrouter.server";

// Reports how many free OpenRouter requests are left today. Counts only, never the key.
export const Route = createFileRoute("/api/quota")({
  server: {
    handlers: {
      GET: async () => {
        const apiKey = process.env["OPENROUTER_API_KEY"];
        const openrouter = apiKey
          ? await fetchOpenRouterFreeQuota(apiKey).catch((error: unknown) => {
              console.error("OpenRouter quota failed", error);
              return undefined;
            })
          : undefined;
        return Response.json(
          { openrouter: openrouter ?? null },
          { headers: { "cache-control": "no-store" } },
        );
      },
    },
  },
});
