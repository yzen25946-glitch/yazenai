import { DownloadIcon } from "lucide-react";

import { promptInstall, useCanInstall } from "@/lib/pwa";

/** Shown only once the browser has offered installation. */
export function InstallButton() {
  const canInstall = useCanInstall();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className="flex items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-soft transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <DownloadIcon className="size-4" />
      تثبيت التطبيق
    </button>
  );
}
