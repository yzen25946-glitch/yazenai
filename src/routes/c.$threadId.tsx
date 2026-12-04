import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/chat/app-shell";
import { ChatWindow } from "@/components/chat/chat-window";

export const Route = createFileRoute("/c/$threadId")({
  head: () => ({
    meta: [
      { title: "محادثة — Yzen AI" },
      { name: "description", content: "محادثتك مع Yzen AI، مساعدك الذكي بالعربية." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "محادثة — Yzen AI" },
      { property: "og:description", content: "محادثتك مع Yzen AI، مساعدك الذكي بالعربية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ThreadPage,
});

function ThreadPage() {
  const { threadId } = Route.useParams();
  return (
    <AppShell activeThreadId={threadId}>
      {/* History lives in the browser, so the conversation renders after hydration. */}
      <ClientOnly fallback={<div className="flex-1" />}>
        <ChatWindow key={threadId} threadId={threadId} />
      </ClientOnly>
    </AppShell>
  );
}
