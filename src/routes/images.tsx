import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/chat/app-shell";
import { MediaStudio } from "@/components/media/media-studio";

export const Route = createFileRoute("/images")({
  head: () => ({
    meta: [
      { title: "إنشاء صورة — Yzen AI" },
      { name: "description", content: "أنشئ صورًا من وصف تكتبه بالعربية مع Yzen AI." },
      { property: "og:title", content: "إنشاء صورة — Yzen AI" },
      { property: "og:description", content: "أنشئ صورًا من وصف تكتبه بالعربية مع Yzen AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <AppShell>
      <MediaStudio kind="image" />
    </AppShell>
  );
}
