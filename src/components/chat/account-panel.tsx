import { LogOutIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { signInErrorMessage, signInWithGoogle, signOutUser, useAuth } from "@/lib/auth";
import { useThreadsSyncFailed } from "@/lib/threads";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

/** Sign-in entry for guests; name and sign-out for signed-in visitors. */
export function AccountPanel() {
  const auth = useAuth();
  const syncFailed = useThreadsSyncFailed();
  const [pending, setPending] = useState(false);

  const handleSignIn = async () => {
    setPending(true);
    try {
      await signInWithGoogle();
      toast.success("تم تسجيل الدخول. محادثاتك تُحفظ الآن في حسابك.");
    } catch (error) {
      console.error("Sign-in failed", error);
      const message = signInErrorMessage(error);
      if (message) toast.error(message);
    } finally {
      setPending(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
    } catch {
      toast.error("تعذّر تسجيل الخروج. حاول مرة أخرى.");
    }
  };

  if (auth.status === "loading") return <div className="h-16" />;

  if (auth.status === "guest") {
    return (
      <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
        <p className="px-2 text-xs leading-relaxed text-muted-foreground">
          محادثاتك محفوظة في هذا المتصفح فقط. سجّل الدخول لحفظها في حسابك وفتحها من أي جهاز.
        </p>
        <button
          type="button"
          onClick={() => void handleSignIn()}
          disabled={pending}
          className="flex items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          <GoogleMark />
          {pending ? "جارٍ تسجيل الدخول…" : "تسجيل الدخول عبر Google"}
        </button>
      </div>
    );
  }

  const { user } = auth;
  const label = user.name ?? user.email ?? "حسابي";
  return (
    <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
      {syncFailed && (
        <p role="alert" className="px-2 text-xs leading-relaxed text-destructive">
          تعذّر الوصول إلى محادثاتك المحفوظة. تحقّق من الاتصال ثم أعد تحميل الصفحة.
        </p>
      )}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-1">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            className="size-9 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
            {label.slice(0, 1)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground" dir="auto">
            {label}
          </p>
          <p className="truncate text-xs text-muted-foreground">محادثاتك محفوظة في حسابك</p>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          aria-label="تسجيل الخروج"
          title="تسجيل الخروج"
          className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <LogOutIcon className="size-4 rtl:rotate-180" />
        </button>
      </div>
    </div>
  );
}
