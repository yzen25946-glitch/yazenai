import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { verifyFirebaseUser } from "@/lib/firebase-token.server";
import { MAX_MEDIA_PROMPT_LENGTH } from "@/lib/media";
import { SIGN_IN_REQUIRED, mediaError, readVideoStatus, startVideo } from "@/lib/media.server";

const bodySchema = z.object({
  prompt: z.string().trim().min(1).max(MAX_MEDIA_PROMPT_LENGTH),
  shape: z.enum(["landscape", "portrait"]).default("landscape"),
});
const jobId = z.string().regex(/^[\w.:-]{1,200}$/);

const plain = (message: string, status: number) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// Called by the «إنشاء فيديو» page: POST starts a job, GET ?id= reports its progress.
// Signed-in visitors only: each video is billed to the owner.
export const Route = createFileRoute("/api/generate-video")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await verifyFirebaseUser(request))) return plain(SIGN_IN_REQUIRED, 401);
        let body: z.infer<typeof bodySchema>;
        try {
          body = bodySchema.parse(await request.json());
        } catch {
          return plain("اكتب وصفًا للفيديو أولًا.", 400);
        }
        try {
          return Response.json(await startVideo(body.prompt, body.shape));
        } catch (error) {
          return mediaError(error, "الفيديو");
        }
      },
      GET: async ({ request }) => {
        if (!(await verifyFirebaseUser(request))) return plain(SIGN_IN_REQUIRED, 401);
        const id = jobId.safeParse(new URL(request.url).searchParams.get("id"));
        if (!id.success) return plain("الطلب غير صالح.", 400);
        try {
          return Response.json(await readVideoStatus(id.data), {
            headers: { "cache-control": "private, no-store" },
          });
        } catch (error) {
          return mediaError(error, "الفيديو");
        }
      },
    },
  },
});
