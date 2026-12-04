<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Chat model calls go to Google's Gemini API with the user's own `GEMINI_API_KEY`, only from `src/routes/api/chat.ts` via `src/lib/gemini.server.ts`. Why: the user asked for their own Gemini key and it must never reach browser code.
- The Gemini model name is `DEFAULT_GEMINI_MODEL` in `src/lib/gemini.server.ts`, overridable with the `GEMINI_MODEL` env var. Why: one place to switch models.
- `vite.config.ts` copies `GEMINI_*` from `.env` into `process.env` for local runs; `.env` stays git-ignored and `.env.example` holds placeholders only.
- Conversations are threads at `/c/$threadId`, all read and written through `src/lib/threads.ts`: localStorage for guests, Firestore `users/{uid}/threads/{id}` (messages as one JSON string, no inline images) when signed in. Why: sign-in is optional and components must not care where history lives.
- Sign-in is Firebase Auth (the user's own Firebase project, config in `src/lib/firebase.ts`), state through `src/lib/auth.ts`. Load Firebase only via `loadFirebase()` (dynamic import, browser only). Why: the user asked for Firebase, and it must stay out of server rendering.
- Chat UI is composed from AI Elements in `src/components/ai-elements/` with `useChat` from `@ai-sdk/react`; the server replies in the AI SDK UI message stream format.
- The app is Arabic and right-to-left (`<html lang="ar" dir="rtl">`): use logical utilities (`ms-`, `me-`, `ps-`, `pe-`, `text-start`) instead of left/right ones.
