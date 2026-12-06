import { Link, useNavigate } from "@tanstack/react-router";
import {
  ImageIcon,
  MessageSquareIcon,
  PanelRightCloseIcon,
  SquarePenIcon,
  Trash2Icon,
  VideoIcon,
} from "lucide-react";

import logo from "@/assets/yzen-logo.png";
import { AccountPanel } from "@/components/chat/account-panel";
import { InstallButton } from "@/components/chat/install-button";
import { SettingsDialog } from "@/components/chat/settings-dialog";
import { deleteThread, useThreads } from "@/lib/threads";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <img src={logo} alt="" width={32} height={32} className="size-8" />
      <span className="font-display text-xl font-bold tracking-wide text-foreground">Yzen AI</span>
    </div>
  );
}

type ThreadSidebarProps = {
  activeThreadId?: string | undefined;
  /** Called after the visitor picks something, so a drawer can close. */
  onNavigate?: () => void;
  /** Shown as a close button beside the name when the menu can be closed. */
  onClose?: (() => void) | undefined;
};

const TOOL_LINK =
  "flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring";
const TOOL_LINK_ACTIVE = { className: "bg-accent font-medium text-accent-foreground" };

export function ThreadSidebar({ activeThreadId, onNavigate, onClose }: ThreadSidebarProps) {
  const threads = useThreads();
  const navigate = useNavigate();

  const handleDelete = (id: string) => {
    deleteThread(id);
    if (id === activeThreadId) {
      onNavigate?.();
      void navigate({ to: "/" });
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <Brand />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق القائمة الجانبية"
            title="إغلاق القائمة الجانبية"
            className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <PanelRightCloseIcon className="size-5" />
          </button>
        )}
      </div>

      <Link
        to="/"
        onClick={onNavigate}
        className="flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-soft transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <SquarePenIcon className="size-4" />
        محادثة جديدة
      </Link>

      <nav aria-label="أدوات الإنشاء" className="-mx-1 flex flex-col gap-1">
        <Link to="/images" onClick={onNavigate} className={TOOL_LINK} activeProps={TOOL_LINK_ACTIVE}>
          <ImageIcon className="size-4 shrink-0 text-muted-foreground" />
          إنشاء صورة
        </Link>
        <Link to="/videos" onClick={onNavigate} className={TOOL_LINK} activeProps={TOOL_LINK_ACTIVE}>
          <VideoIcon className="size-4 shrink-0 text-muted-foreground" />
          إنشاء فيديو
        </Link>
      </nav>

      <nav aria-label="سجل المحادثات" className="flex min-h-0 flex-1 flex-col">
        <h2 className="px-2 pb-2 text-xs font-medium text-muted-foreground">المحادثات السابقة</h2>
        {threads.length === 0 ? (
          <p className="px-2 text-sm leading-relaxed text-muted-foreground">
            لا توجد محادثات بعد. ابدأ بكتابة رسالتك الأولى.
          </p>
        ) : (
          <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 pb-2">
            {threads.map((thread) => {
              const active = thread.id === activeThreadId;
              return (
                <li
                  key={thread.id}
                  className={cn(
                    "grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-xl transition-colors",
                    active ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
                  )}
                >
                  <Link
                    to="/c/$threadId"
                    params={{ threadId: thread.id }}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className="flex min-w-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <MessageSquareIcon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate" dir="auto">
                      {thread.title}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(thread.id)}
                    aria-label={`حذف المحادثة: ${thread.title}`}
                    className="me-1 grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Trash2Icon className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      <SettingsDialog />
      <InstallButton />
      <AccountPanel />
    </div>
  );
}
