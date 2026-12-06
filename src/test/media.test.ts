import { describe, expect, it } from "vitest";

import { readBearerToken, verifyFirebaseUser } from "@/lib/firebase-token.server";

describe("image and video creation is for signed-in visitors only", () => {
  it("reads the sign-in proof only from a Bearer header", () => {
    expect(readBearerToken("Bearer abc.def.ghi")).toBe("abc.def.ghi");
    expect(readBearerToken(null)).toBeNull();
    expect(readBearerToken("Basic abc")).toBeNull();
    expect(readBearerToken("Bearer ")).toBeNull();
  });

  it("treats a request without sign-in, or with a forged one, as a guest", async () => {
    const url = "https://example.com/api/generate-image";
    expect(await verifyFirebaseUser(new Request(url))).toBeNull();
    const forged = new Request(url, { headers: { authorization: "Bearer not-a-real-token" } });
    expect(await verifyFirebaseUser(forged)).toBeNull();
  });
});
