import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/chat/app-shell";
import { ChatWindow } from "@/components/chat/chat-window";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth";
import { useThreadsReady } from "@/lib/threads";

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
        <ThreadLoader threadId={threadId} />
      </ClientOnly>
    </AppShell>
  );
}

// Waits until we know whose history to show (this browser's or the account's),
// and starts the conversation afresh when the visitor signs in or out.
function ThreadLoader({ threadId }: { threadId: string }) {
  const auth = useAuth();
  const ready = useThreadsReady();
  if (!ready) {
    return (
      <div className="grid flex-1 place-items-center" role="status" aria-label="جارٍ التحميل">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }
  const owner = auth.status === "user" ? auth.user.uid : "guest";
  return <ChatWindow key={`${threadId}:${owner}`} threadId={threadId} />;
}
