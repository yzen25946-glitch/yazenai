import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { AppShell } from "@/components/chat/app-shell";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Yzen AI — مساعدك الذكي بالعربية" },
      {
        name: "description",
        content: "Yzen AI مساعد ذكاء اصطناعي بواجهة عربية هادئة، يجيب عن أسئلتك فورًا.",
      },
      { property: "og:title", content: "Yzen AI — مساعدك الذكي بالعربية" },
      {
        property: "og:description",
        content: "Yzen AI مساعد ذكاء اصطناعي بواجهة عربية هادئة، يجيب عن أسئلتك فورًا.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// "/" always opens a fresh conversation at its own address.
function Index() {
  const navigate = useNavigate();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void navigate({
      to: "/c/$threadId",
      params: { threadId: crypto.randomUUID() },
      replace: true,
    });
  }, [navigate]);

  return (
    <AppShell>
      <div className="flex-1" />
    </AppShell>
  );
}
