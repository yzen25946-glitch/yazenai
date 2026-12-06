// Server-only: checks that a request comes from a visitor signed in through Firebase Auth.
import { createRemoteJWKSet, jwtVerify } from "jose";

import { firebaseConfig } from "@/lib/firebase";

const JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

let keys: ReturnType<typeof createRemoteJWKSet> | null = null;

/** The token of an `Authorization: Bearer <token>` header, or null. */
export function readBearerToken(header: string | null): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return match?.[1] ?? null;
}

/** The signed-in visitor's Firebase uid, or null when the request carries no valid sign-in. */
export async function verifyFirebaseUser(request: Request): Promise<string | null> {
  const token = readBearerToken(request.headers.get("authorization"));
  if (!token) return null;
  keys ??= createRemoteJWKSet(new URL(JWKS_URL));
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: `https://securetoken.google.com/${firebaseConfig.projectId}`,
      audience: firebaseConfig.projectId,
      algorithms: ["RS256"],
    });
    return typeof payload.sub === "string" && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}
