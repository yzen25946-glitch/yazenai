import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { CopyIcon, RefreshCwIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import logo from "@/assets/yzen-logo.png";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import type { PromptInputMessage } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Composer } from "@/components/chat/composer";
import { getPreferences } from "@/lib/preferences";
import { recordQuota } from "@/lib/quota";
import { getThread, saveThread } from "@/lib/threads";

const SUGGESTIONS = [
  "اشرح لي الذكاء الاصطناعي ببساطة",
  "اقترح خطة مذاكرة لأسبوع واحد",
  "اكتب رسالة شكر قصيرة لزميل",
  "أعطني وصفة عشاء سريعة وصحية",
];

const messageText = (message: UIMessage) =>
  message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");

/** The chosen model and custom instructions, read at send time so changes apply at once. */
const requestOptions = () => {
  const { model, instructions, search } = getPreferences();
  return { body: { model, instructions, search } };
};

const ARABIC = /[\u0600-\u06FF]/;

/** One conversation: its messages, the streaming reply and the composer. */
export function ChatWindow({ threadId }: { threadId: string }) {
  const [initialMessages] = useState<UIMessage[]>(() => getThread(threadId)?.messages ?? []);
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        // Replies carry what is left of the model's daily allowance; keep it for the settings window.
        fetch: async (input, init) => {
          const response = await fetch(input, init);
          recordQuota(response);
          return response;
        },
      }),
    [],
  );
  const { messages, sendMessage, regenerate, stop, status, error, clearError } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
  });

  // Only write to history once the visitor has changed this conversation.
  const changed = useRef(false);
  useEffect(() => {
    if (!changed.current || messages.length === 0 || status === "streaming") return;
    if (!saveThread(threadId, messages)) {
      toast.error("تعذّر حفظ المحادثة: المساحة ممتلئة أو المحادثة طويلة جدًا. احذف بعض المحادثات القديمة.");
    }
  }, [messages, status, threadId]);

  const handleSend = (message: PromptInputMessage) => {
    changed.current = true;
    clearError();
    void sendMessage({ text: message.text, files: message.files }, requestOptions());
  };

  const handleRetry = () => {
    changed.current = true;
    clearError();
    void regenerate(requestOptions());
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ الرد");
    } catch {
      toast.error("تعذّر النسخ");
    }
  };

  const busy = status === "submitted" || status === "streaming";
  const lastMessage = messages[messages.length - 1];
  const errorText =
    error && ARABIC.test(error.message)
      ? error.message
      : "حدث خطأ أثناء الاتصال. تحقّق من الإنترنت ثم حاول مجددًا.";

  return (
    <>
      <Conversation className="min-h-0">
        <ConversationContent className="mx-auto w-full max-w-3xl gap-6 px-4 py-6">
          {messages.length === 0 ? (
            <ConversationEmptyState className="min-h-[60dvh] gap-5">
              <img src={logo} alt="" width={96} height={96} className="size-24 drop-shadow-sm" />
              <div className="space-y-2">
                <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
                  مرحبًا، أنا Yzen
                </h1>
                <p className="text-base text-muted-foreground sm:text-lg">كيف أساعدك اليوم؟</p>
              </div>
              <div className="grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleSend({ text: suggestion, files: [] })}
                    className="rounded-2xl border border-border bg-glass px-4 py-3 text-start text-sm text-foreground backdrop-blur-md transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </ConversationEmptyState>
          ) : (
            messages.map((message) => {
              const text = messageText(message);
              const images = message.parts.filter((part) => part.type === "file");
              const sources = message.parts.filter((part) => part.type === "source-url");
              const isLast = message.id === lastMessage?.id;
              const streamingThis = isLast && status === "streaming";
              return (
                <Message from={message.role} key={message.id}>
                  {images.length > 0 && (
                    <div className="ms-auto flex flex-wrap justify-end gap-2">
                      {images.map((image, index) => (
                        <img
                          key={`${message.id}-${index}`}
                          src={image.url}
                          alt={image.filename ?? "صورة مرفقة"}
                          className="size-28 rounded-2xl border border-border object-cover"
                        />
                      ))}
                    </div>
                  )}
                  {text &&
                    (message.role === "assistant" ? (
                      <MessageContent>
                        <MessageResponse isAnimating={streamingThis}>{text}</MessageResponse>
                      </MessageContent>
                    ) : (
                      <MessageContent>
                        <p dir="auto" className="whitespace-pre-wrap">
                          {text}
                        </p>
                      </MessageContent>
                    ))}
                  {sources.length > 0 && !streamingThis && (
                    <div className="rounded-2xl border border-border bg-glass px-4 py-3 text-sm backdrop-blur-md">
                      <p className="mb-1.5 font-medium text-foreground">المصادر</p>
                      <ol className="list-decimal space-y-1 ps-5 text-muted-foreground">
                        {sources.map((source) => (
                          <li key={source.sourceId}>
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noreferrer noopener"
                              dir="auto"
                              className="break-all text-primary underline-offset-4 hover:underline"
                            >
                              {source.title ?? source.url}
                            </a>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {message.role === "assistant" && text && !streamingThis && (
                    <MessageActions>
                      <MessageAction label="نسخ الرد" onClick={() => void copy(text)}>
                        <CopyIcon className="size-4" />
                      </MessageAction>
                      {isLast && !busy && (
                        <MessageAction label="إعادة توليد الرد" onClick={handleRetry}>
                          <RefreshCwIcon className="size-4" />
                        </MessageAction>
                      )}
                    </MessageActions>
                  )}
                </Message>
              );
            })
          )}

          {status === "submitted" && (
            <Message from="assistant">
              <MessageContent>
                <Shimmer>Yzen يفكّر…</Shimmer>
              </MessageContent>
            </Message>
          )}

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground"
            >
              <span>{errorText}</span>
              <button
                type="button"
                onClick={handleRetry}
                className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                إعادة المحاولة
              </button>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton aria-label="الانتقال إلى آخر الرسائل" />
      </Conversation>

      <Composer
        status={status}
        onSend={handleSend}
        onStop={() => void stop()}
        focusKey={`${threadId}:${busy ? "busy" : "idle"}`}
      />
    </>
  );
}
