import { DownloadIcon, ImageIcon, SparklesIcon, VideoIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { signInErrorMessage, signInWithGoogle, useAuth } from "@/lib/auth";
import {
  MAX_MEDIA_PROMPT_LENGTH,
  createImageItem,
  createVideoItem,
  saveMediaItem,
  useMediaState,
  type ImageShape,
  type MediaKind,
} from "@/lib/media";
import { cn } from "@/lib/utils";

const COPY = {
  image: {
    title: "إنشاء صورة",
    intro: "اكتب وصفًا لما تتخيّله، وسيرسمه Yzen AI لك.",
    placeholder: "مثال: حديقة يابانية وقت الغروب تتساقط فيها أزهار الساكورا",
    action: "أنشئ الصورة",
    busy: "جارٍ رسم الصورة… قد يستغرق ذلك نحو دقيقة.",
    empty: "ستظهر صورك هنا.",
    save: "تحميل الصورة",
    Icon: ImageIcon,
  },
  video: {
    title: "إنشاء فيديو",
    intro: "اكتب وصفًا لمشهد قصير، وسيحوّله Yzen AI إلى فيديو من 5 ثوانٍ.",
    placeholder: "مثال: قارب صغير يعبر بحيرة هادئة تحيط بها أشجار الساكورا",
    action: "أنشئ الفيديو",
    busy: "جارٍ إنشاء الفيديو… قد يستغرق ذلك عدة دقائق، أبقِ الصفحة مفتوحة.",
    empty: "ستظهر مقاطعك هنا.",
    save: "تحميل الفيديو",
    Icon: VideoIcon,
  },
} as const;

const SHAPES: { value: ImageShape; label: string; forVideo: boolean }[] = [
  { value: "square", label: "مربّع", forVideo: false },
  { value: "landscape", label: "عرضي", forVideo: true },
  { value: "portrait", label: "طولي", forVideo: true },
];

/** The «إنشاء صورة» and «إنشاء فيديو» pages: a description box and this visit's results. */
export function MediaStudio({ kind }: { kind: MediaKind }) {
  const copy = COPY[kind];
  const auth = useAuth();
  const media = useMediaState();
  const [prompt, setPrompt] = useState("");
  const [shape, setShape] = useState<ImageShape>(kind === "image" ? "square" : "landscape");
  const [signingIn, setSigningIn] = useState(false);

  const job = media.jobs[kind];
  const error = media.errors[kind];
  const items = media.items.filter((item) => item.kind === kind);
  const signedIn = auth.status === "user";

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || job || !signedIn) return;
    if (kind === "image") void createImageItem(text, shape);
    else void createVideoItem(text, shape === "portrait" ? "portrait" : "landscape");
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (signInError) {
      const message = signInErrorMessage(signInError);
      if (message) toast.error(message);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
        <header className="flex flex-col items-center gap-2 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft">
            <copy.Icon className="size-6" />
          </span>
          <h1 className="font-display text-3xl font-bold text-foreground">{copy.title}</h1>
          <p className="text-base text-muted-foreground">{copy.intro}</p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 rounded-[28px] border border-border bg-card p-4 shadow-soft"
        >
          <label htmlFor={`${kind}-prompt`} className="sr-only">
            وصف {kind === "image" ? "الصورة" : "الفيديو"}
          </label>
          <textarea
            id={`${kind}-prompt`}
            dir="auto"
            rows={3}
            value={prompt}
            maxLength={MAX_MEDIA_PROMPT_LENGTH}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={copy.placeholder}
            className="w-full resize-none bg-transparent px-2 py-1 text-base text-foreground outline-hidden placeholder:text-muted-foreground"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="radiogroup" aria-label="شكل الإطار" className="flex gap-1">
              {SHAPES.filter((option) => kind === "image" || option.forVideo).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={shape === option.value}
                  onClick={() => setShape(option.value)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    shape === option.value
                      ? "bg-accent font-medium text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/60",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={!signedIn || !prompt.trim() || job !== null}
              className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            >
              <SparklesIcon className="size-4" />
              {copy.action}
            </button>
          </div>
        </form>

        {auth.status === "guest" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-glass px-4 py-3 text-sm text-foreground backdrop-blur-md">
            <p>سجّل الدخول أولًا لتستخدم «{copy.title}».</p>
            <button
              type="button"
              onClick={() => void handleSignIn()}
              disabled={signingIn}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
            >
              {signingIn ? "جارٍ تسجيل الدخول…" : "تسجيل الدخول عبر Google"}
            </button>
          </div>
        )}

        {job && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-2xl border border-border bg-glass px-4 py-4 text-sm text-foreground backdrop-blur-md"
          >
            <div className="flex items-center gap-3">
              <Spinner className="size-5 shrink-0 text-primary" />
              <p>{copy.busy}</p>
            </div>
            {job.progress !== null && (
              <div className="flex items-center gap-3">
                <Progress value={job.progress} className="h-2 flex-1" />
                <span className="w-10 text-end text-xs tabular-nums text-muted-foreground">
                  {Math.round(job.progress)}%
                </span>
              </div>
            )}
          </div>
        )}

        {error && !job && (
          <p
            role="alert"
            className="rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground"
          >
            {error}
          </p>
        )}

        {items.length === 0 && !job ? (
          <p className="text-center text-sm text-muted-foreground">{copy.empty}</p>
        ) : (
          <ul className="flex flex-col gap-5">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-3 shadow-soft"
              >
                {item.kind === "image" ? (
                  <img src={item.url} alt={item.prompt} className="w-full rounded-2xl" />
                ) : (
                  <video src={item.url} controls playsInline className="w-full rounded-2xl" />
                )}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-1">
                  <p dir="auto" className="truncate text-sm text-muted-foreground">
                    {item.prompt}
                  </p>
                  <button
                    type="button"
                    onClick={() => void saveMediaItem(item)}
                    className="flex shrink-0 items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <DownloadIcon className="size-4" />
                    {copy.save}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
