import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/chat/app-shell";
import { MediaStudio } from "@/components/media/media-studio";

export const Route = createFileRoute("/videos")({
  head: () => ({
    meta: [
      { title: "إنشاء فيديو — Yzen AI" },
      { name: "description", content: "حوّل وصفًا تكتبه بالعربية إلى فيديو قصير مع Yzen AI." },
      { property: "og:title", content: "إنشاء فيديو — Yzen AI" },
      { property: "og:description", content: "حوّل وصفًا تكتبه بالعربية إلى فيديو قصير مع Yzen AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <AppShell>
      <MediaStudio kind="video" />
    </AppShell>
  );
}
