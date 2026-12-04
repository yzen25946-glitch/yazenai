import { Link } from "@tanstack/react-router";
import { MenuIcon, SquarePenIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import sakuraBackground from "@/assets/sakura-bg.jpg";
import { Brand, ThreadSidebar } from "@/components/chat/thread-sidebar";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type AppShellProps = {
  activeThreadId?: string | undefined;
  children: ReactNode;
};

/** Sakura backdrop, conversation history (side panel or drawer) and the chat area. */
export function AppShell({ activeThreadId, children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="relative isolate flex h-dvh overflow-hidden">
      <img
        src={sakuraBackground}
        alt=""
        fetchPriority="high"
        width={1792}
        height={1008}
        className="absolute inset-0 -z-20 size-full object-cover"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-background/45" />

      <aside className="hidden w-72 shrink-0 border-e border-border/70 bg-glass backdrop-blur-xl md:block">
        <ThreadSidebar activeThreadId={activeThreadId} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border/60 bg-glass px-3 py-2 backdrop-blur-xl md:hidden">
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger
              aria-label="فتح سجل المحادثات"
              className="grid size-10 place-items-center rounded-full text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <MenuIcon className="size-5" />
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[85vw] max-w-xs border-border bg-background p-0 pt-8 [&>button]:left-4 [&>button]:right-auto"
            >
              <SheetTitle className="sr-only">سجل المحادثات</SheetTitle>
              <ThreadSidebar
                activeThreadId={activeThreadId}
                onNavigate={() => setDrawerOpen(false)}
              />
            </SheetContent>
          </Sheet>
          <Brand className="justify-self-center" />
          <Link
            to="/"
            aria-label="محادثة جديدة"
            className="grid size-10 place-items-center rounded-full text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
          >
            <SquarePenIcon className="size-5" />
          </Link>
        </header>

        {children}
      </div>
    </div>
  );
}
