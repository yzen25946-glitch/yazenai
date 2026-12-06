import { SettingsIcon } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ModelOptions } from "@/components/chat/model-options";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MAX_INSTRUCTIONS_LENGTH } from "@/lib/models";
import { getPreferences, savePreferences } from "@/lib/preferences";

/** Sidebar entry that opens the visitor's standing choices: model and custom instructions. */
export function SettingsDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring">
        <SettingsIcon className="size-4 shrink-0 text-muted-foreground" />
        الإعدادات والتفضيلات
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto [&>button]:left-4 [&>button]:right-auto">
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle>الإعدادات والتفضيلات</DialogTitle>
          <DialogDescription>
            اختر النموذج واكتب ما تريد أن يلتزم به Yzen في كل محادثة.
          </DialogDescription>
        </DialogHeader>
        <SettingsForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SettingsForm({ onDone }: { onDone: () => void }) {
  const [draft, setDraft] = useState(getPreferences);
  const modelId = useId();
  const instructionsId = useId();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (savePreferences(draft)) {
      toast.success("تم حفظ الإعدادات.");
    } else {
      toast.error("تعذّر حفظ الإعدادات في هذا المتصفح.");
    }
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label htmlFor={modelId} className="text-sm font-medium text-foreground">
          النموذج
        </label>
        <Select
          dir="rtl"
          value={draft.model}
          onValueChange={(model) => setDraft((current) => ({ ...current, model }))}
        >
          <SelectTrigger id={modelId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <ModelOptions />
          </SelectContent>
        </Select>
        <p className="text-xs leading-relaxed text-muted-foreground">
          نماذج ChatGPT تعمل بمفتاح OpenAI الخاص بك وتُحسب على رصيدك هناك.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={instructionsId} className="text-sm font-medium text-foreground">
          تعليماتك وتفضيلاتك
        </label>
        <Textarea
          id={instructionsId}
          dir="auto"
          rows={6}
          maxLength={MAX_INSTRUCTIONS_LENGTH}
          value={draft.instructions}
          onChange={(event) =>
            setDraft((current) => ({ ...current, instructions: event.target.value }))
          }
          placeholder="مثال: اسمي يزن. احترم صانعك Yzen. أفضّل الإجابات المختصرة المباشرة."
          className="resize-y"
        />
        <p className="text-xs text-muted-foreground">
          {draft.instructions.length} / {MAX_INSTRUCTIONS_LENGTH} — تُحفظ في هذا المتصفح وتُرسل مع
          كل رسالة.
        </p>
      </div>

      <button
        type="submit"
        className="self-start rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground shadow-soft transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        حفظ
      </button>
    </form>
  );
}
