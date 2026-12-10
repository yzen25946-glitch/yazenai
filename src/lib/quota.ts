// What is left of a model's free daily allowance. Client-safe: numbers only.

export type Quota = { remaining: number; limit: number };

/** Reads a remaining/limit pair; undefined unless both are whole, sensible numbers. */
export function toQuota(remaining: unknown, limit: unknown): Quota | undefined {
  const left = Number(remaining);
  const total = Number(limit);
  if (remaining === null || remaining === "" || limit === null || limit === "") return undefined;
  if (!Number.isInteger(left) || !Number.isInteger(total) || left < 0 || total <= 0) return undefined;
  return { remaining: Math.min(left, total), limit: total };
}

const STORAGE_KEY = "yzen.quota.v1";

/** The allowances last reported with a reply, by model id, as kept in this browser. */
export function readQuotas(): Record<string, Quota> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (typeof stored !== "object" || stored === null) return {};
    const quotas: Record<string, Quota> = {};
    for (const [model, value] of Object.entries(stored as Record<string, Partial<Quota>>)) {
      const quota = toQuota(value?.remaining, value?.limit);
      if (quota) quotas[model] = quota;
    }
    return quotas;
  } catch {
    return {};
  }
}

/** Remembers the allowance a chat reply reported for its model, if it reported one. */
export function recordQuota(response: Response): void {
  const model = response.headers.get("x-quota-model");
  const quota = toQuota(
    response.headers.get("x-quota-remaining"),
    response.headers.get("x-quota-limit"),
  );
  if (!model || !quota) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readQuotas(), [model]: quota }));
  } catch {
    // Storage full or blocked: the figure is only informational.
  }
}
