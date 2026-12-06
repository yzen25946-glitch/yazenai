import { SelectGroup, SelectItem, SelectLabel } from "@/components/ui/select";
import { CHAT_MODELS, PROVIDER_LABELS, type ChatProvider } from "@/lib/models";

const PROVIDERS = Object.keys(PROVIDER_LABELS) as ChatProvider[];

/** The model list grouped by company, for use inside any Select content. */
export function ModelOptions() {
  return PROVIDERS.map((provider) => (
    <SelectGroup key={provider}>
      <SelectLabel className="text-xs text-muted-foreground">{PROVIDER_LABELS[provider]}</SelectLabel>
      {CHAT_MODELS.filter((model) => model.provider === provider).map((model) => (
        <SelectItem key={model.id} value={model.id}>
          {model.label}
        </SelectItem>
      ))}
    </SelectGroup>
  ));
}
