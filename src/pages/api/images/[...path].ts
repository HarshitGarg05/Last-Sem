import type { APIRoute } from "astro";
import { getBucket } from "../../../db/client";

export const GET: APIRoute = async ({ params, locals }) => {
  const path = params.path;
  if (!path) {
    return new Response("Image path required", { status: 400 });
  }

  const bucket = getBucket(locals);
  if (!bucket) {
    return new Response("Storage service unavailable", { status: 500 });
  }

  try {
    const object = await bucket.get(path);
    if (!object) {
      return new Response("Image not found", { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "image/webp");
    }

    return new Response(object.body, { headers });
  } catch (e) {
    console.error("Image serving error:", e);
    return new Response("Error serving image", { status: 500 });
  }
};
