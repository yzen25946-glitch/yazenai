import { CopyIcon, DownloadIcon } from "lucide-react";
import { toast } from "sonner";

/**
 * Replace this with your own GitHub repository. The .deb is attached to its releases by
 * .github/workflows/build-linux.yml.
 */
const RELEASES_URL = "https://github.com/your-username/yzen-ai/releases/tag/linux-latest";

const INSTALL_COMMAND = "sudo apt install ./yzen-ai_*_amd64.deb";

/** Settings entry: where to get the Linux package and the command that installs it. */
export function LinuxDownload() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_COMMAND);
      toast.success("تم نسخ أمر التثبيت.");
    } catch {
      toast.error("تعذّر النسخ من هذا المتصفح.");
    }
  };

  return (
    <section className="flex flex-col gap-2" aria-labelledby="linux-download-heading">
      <h3 id="linux-download-heading" className="text-sm font-medium text-foreground">
        تنزيل Yzen AI لنظام Linux
      </h3>
      <p className="text-xs leading-relaxed text-muted-foreground">
        حمّل ملف <span dir="ltr">.deb</span> من صفحة الإصدارات، ثم ثبّته من الطرفية.
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2">
        <code dir="ltr" className="min-w-0 truncate text-xs text-foreground">
          {INSTALL_COMMAND}
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label="نسخ أمر التثبيت"
          title="نسخ أمر التثبيت"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <CopyIcon className="size-4" />
        </button>
      </div>
      <a
        href={RELEASES_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-flex w-fit items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <DownloadIcon className="size-4" />
        تنزيل لنظام Linux (.deb)
      </a>
    </section>
  );
}