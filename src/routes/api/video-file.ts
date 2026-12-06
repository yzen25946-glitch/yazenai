import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { verifyFirebaseUser } from "@/lib/firebase-token.server";
import { SIGN_IN_REQUIRED, mediaError, readVideoFile } from "@/lib/media.server";

const jobId = z.string().regex(/^[\w.:-]{1,200}$/);

const plain = (message: string, status: number) =>
  new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// Hands the finished video's bytes to the «إنشاء فيديو» page. Signed-in visitors only.
export const Route = createFileRoute("/api/video-file")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await verifyFirebaseUser(request))) return plain(SIGN_IN_REQUIRED, 401);
        const id = jobId.safeParse(new URL(request.url).searchParams.get("id"));
        if (!id.success) return plain("الطلب غير صالح.", 400);
        try {
          return await readVideoFile(id.data);
        } catch (error) {
          return mediaError(error, "الفيديو");
        }
      },
    },
  },
});
