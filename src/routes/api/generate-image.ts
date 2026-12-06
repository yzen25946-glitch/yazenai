import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { verifyFirebaseUser } from "@/lib/firebase-token.server";
import { IMAGE_SIZES, MAX_MEDIA_PROMPT_LENGTH } from "@/lib/media";
import { SIGN_IN_REQUIRED, createImage, mediaError } from "@/lib/media.server";

const bodySchema = z.object({
  prompt: z.string().trim().min(1).max(MAX_MEDIA_PROMPT_LENGTH),
  shape: z.enum(Object.keys(IMAGE_SIZES) as [keyof typeof IMAGE_SIZES]).default("square"),
});

const plain = (message: string, status: number) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// Called by the «إنشاء صورة» page. Signed-in visitors only: each image is billed to the owner.
export const Route = createFileRoute("/api/generate-image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await verifyFirebaseUser(request))) return plain(SIGN_IN_REQUIRED, 401);
        let body: z.infer<typeof bodySchema>;
        try {
          body = bodySchema.parse(await request.json());
        } catch {
          return plain("اكتب وصفًا للصورة أولًا.", 400);
        }
        try {
          return Response.json({ image: await createImage(body.prompt, body.shape) });
        } catch (error) {
          return mediaError(error, "الصورة");
        }
      },
    },
  },
});
