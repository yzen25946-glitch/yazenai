import { describe, expect, it } from "vitest";

import { isServiceWorkerRefused } from "@/lib/pwa";

describe("offline service worker registration", () => {
  it("runs on the published site and on custom domains", () => {
    expect(isServiceWorkerRefused("yazenai.lovable.app", "", false, true)).toBe(false);
    expect(isServiceWorkerRefused("preview-v2--shop.example.com", "", false, true)).toBe(false);
  });

  it("never runs in editor previews, iframes, dev or with ?sw=off", () => {
    const preview = "id-preview--d5913e76-d3ec-59d2-a478-aa1f8f997aea.lovable.app";
    expect(isServiceWorkerRefused(preview, "", false, true)).toBe(true);
    expect(isServiceWorkerRefused("preview-12--yazenai.lovable.app", "", false, true)).toBe(true);
    expect(isServiceWorkerRefused("project--abc-123-dev.lovable.app", "", false, true)).toBe(true);
    expect(isServiceWorkerRefused("x.lovableproject.com", "", false, true)).toBe(true);
    expect(isServiceWorkerRefused("yazenai.lovable.app", "", true, true)).toBe(true);
    expect(isServiceWorkerRefused("yazenai.lovable.app", "", false, false)).toBe(true);
    expect(isServiceWorkerRefused("yazenai.lovable.app", "?sw=off", false, true)).toBe(true);
  });
});
