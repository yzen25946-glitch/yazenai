import type { ChatStatus } from "ai";
import { ArrowUpIcon, GlobeIcon, MicIcon, PlusIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  Attachment,
  AttachmentPreview,
  AttachmentRemove,
  Attachments,
} from "@/components/ai-elements/attachments";
import {
  PromptInput,
  PromptInputActionAddAttachments,
  PromptInputActionMenu,
  PromptInputActionMenuContent,
  PromptInputActionMenuTrigger,
  PromptInputButton,
  PromptInputFooter,
  PromptInputHeader,
  type PromptInputMessage,
  PromptInputProvider,
  PromptInputSelect,
  PromptInputSelectContent,
  PromptInputSelectTrigger,
  PromptInputSelectValue,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  usePromptInputAttachments,
  usePromptInputController,
} from "@/components/ai-elements/prompt-input";
import { ModelOptions } from "@/components/chat/model-options";
import { savePreferences, usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";

const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

type SpeechResultEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};
type SpeechRecognizer = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = {
  SpeechRecognition?: new () => SpeechRecognizer;
  webkitSpeechRecognition?: new () => SpeechRecognizer;
};

type ComposerProps = {
  status: ChatStatus;
  onSend: (message: PromptInputMessage) => void;
  onStop: () => void;
  /** Changes whenever the textarea should take focus again. */
  focusKey: string;
};

export function Composer(props: ComposerProps) {
  return (
    <PromptInputProvider>
      <ComposerInner {...props} />
    </PromptInputProvider>
  );
}

function AttachmentStrip() {
  const attachments = usePromptInputAttachments();
  if (attachments.files.length === 0) return null;
  return (
    <PromptInputHeader>
      <Attachments variant="grid" className="ml-0">
        {attachments.files.map((file) => (
          <Attachment key={file.id} data={file} onRemove={() => attachments.remove(file.id)}>
            <AttachmentPreview />
            <AttachmentRemove label="إزالة الصورة" />
          </Attachment>
        ))}
      </Attachments>
    </PromptInputHeader>
  );
}

function ComposerInner({ status, onSend, onStop, focusKey }: ComposerProps) {
  const controller = usePromptInputController();
  const preferences = usePreferences();
  const containerRef = useRef<HTMLDivElement>(null);
  const recognizerRef = useRef<SpeechRecognizer | null>(null);
  const [listening, setListening] = useState(false);

  const busy = status === "submitted" || status === "streaming";
  const text = controller.textInput.value;
  const hasContent = text.trim().length > 0 || controller.attachments.files.length > 0;

  const focusTextarea = useCallback(() => {
    containerRef.current?.querySelector("textarea")?.focus();
  }, []);

  useEffect(() => {
    focusTextarea();
  }, [focusKey, focusTextarea]);

  useEffect(() => () => recognizerRef.current?.stop(), []);

  const toggleDictation = () => {
    if (listening) {
      recognizerRef.current?.stop();
      return;
    }
    const speech = window as unknown as SpeechWindow;
    const Recognizer = speech.SpeechRecognition ?? speech.webkitSpeechRecognition;
    if (!Recognizer) {
      toast.error("الإملاء الصوتي غير مدعوم في هذا المتصفح.");
      return;
    }
    const recognizer = new Recognizer();
    const before = controller.textInput.value.trim();
    recognizer.lang = "ar-SA";
    recognizer.interimResults = true;
    recognizer.continuous = true;
    recognizer.onresult = (event) => {
      const spoken = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      controller.textInput.setInput([before, spoken].filter(Boolean).join(" "));
    };
    recognizer.onerror = () => {
      toast.error("تعذّر استخدام الميكروفون. تحقّق من إذن المتصفح.");
    };
    recognizer.onend = () => {
      setListening(false);
      recognizerRef.current = null;
      focusTextarea();
    };
    recognizerRef.current = recognizer;
    setListening(true);
    recognizer.start();
  };

  const handleSubmit = (message: PromptInputMessage) => {
    if (busy) return;
    if (!message.text.trim() && message.files.length === 0) return;
    recognizerRef.current?.stop();
    onSend(message);
    focusTextarea();
  };

  return (
    <div ref={containerRef} className="mx-auto w-full max-w-3xl px-3 pb-3 sm:px-4 sm:pb-4">
      <PromptInput
        accept="image/*"
        multiple
        maxFiles={MAX_IMAGES}
        maxFileSize={MAX_IMAGE_BYTES}
        onError={(error) => {
          toast.error(
            error.code === "max_file_size"
              ? "حجم الصورة يتجاوز 4 ميغابايت."
              : error.code === "max_files"
                ? `يمكن إرفاق ${MAX_IMAGES} صور كحدّ أقصى.`
                : "يمكن إرفاق الصور فقط.",
          );
        }}
        onSubmit={handleSubmit}
        className="**:data-[slot=input-group]:rounded-[28px] **:data-[slot=input-group]:border-border **:data-[slot=input-group]:bg-card **:data-[slot=input-group]:shadow-soft"
      >
        <AttachmentStrip />
        <PromptInputTextarea
          aria-label="رسالتك"
          dir="auto"
          placeholder="اسأل Yzen أي شيء…"
          className="max-h-48 min-h-12 px-5 pt-4 text-base text-foreground placeholder:text-muted-foreground md:text-base"
        />
        <PromptInputFooter className="px-2.5 pb-2.5">
          <PromptInputTools>
            <PromptInputActionMenu>
              <PromptInputActionMenuTrigger
                aria-label="إضافة مرفق"
                className="size-9 rounded-full text-foreground hover:bg-accent"
              >
                <PlusIcon className="size-5" />
              </PromptInputActionMenuTrigger>
              <PromptInputActionMenuContent align="start">
                <PromptInputActionAddAttachments label="إرفاق صور" />
              </PromptInputActionMenuContent>
            </PromptInputActionMenu>
            <PromptInputSelect
              dir="rtl"
              value={preferences.model}
              onValueChange={(model) => savePreferences({ model })}
            >
              <PromptInputSelectTrigger
                aria-label="اختيار النموذج"
                className="h-9 max-w-44 rounded-full px-3 text-sm text-foreground hover:bg-accent sm:max-w-none"
              >
                <PromptInputSelectValue />
              </PromptInputSelectTrigger>
              <PromptInputSelectContent>
                <ModelOptions />
              </PromptInputSelectContent>
            </PromptInputSelect>
            <PromptInputButton
              aria-label="البحث في Google"
              aria-pressed={preferences.search}
              title="البحث في Google عن معلومات حديثة (يعمل مع نماذج Gemini)"
              onClick={() => savePreferences({ search: !preferences.search })}
              className={cn(
                "h-9 gap-1.5 rounded-full px-2.5 text-sm text-foreground hover:bg-accent",
                preferences.search && "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              <GlobeIcon className="size-4" />
              <span className="hidden sm:inline">بحث</span>
            </PromptInputButton>
          </PromptInputTools>
          <PromptInputTools>
            <PromptInputButton
              aria-label={listening ? "إيقاف الإملاء الصوتي" : "الإملاء الصوتي"}
              aria-pressed={listening}
              onClick={toggleDictation}
              className={cn(
                "size-9 rounded-full text-foreground hover:bg-accent",
                listening && "animate-pulse bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              <MicIcon className="size-5" />
            </PromptInputButton>
            <PromptInputSubmit
              status={status}
              onStop={onStop}
              disabled={!busy && !hasContent}
              aria-label={busy ? "إيقاف الرد" : "إرسال"}
              className="size-9 rounded-full"
            >
              {busy ? undefined : <ArrowUpIcon className="size-5" />}
            </PromptInputSubmit>
          </PromptInputTools>
        </PromptInputFooter>
      </PromptInput>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        قد يخطئ Yzen AI أحيانًا، فتحقّق من المعلومات المهمة.
      </p>
    </div>
  );
}
