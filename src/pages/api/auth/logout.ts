import type { APIRoute } from "astro";
import { getDb } from "../../../db/client";

export const POST: APIRoute = async ({ cookies, redirect, locals }) => {
  const db = getDb(locals);
  const sessionId = cookies.get("session_id")?.value;

  if (sessionId && db) {
    try {
      await db.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run();
    } catch (e) {
      console.error("Logout database deletion error:", e);
    }
  }

  // Clear cookie
  cookies.delete("session_id", { path: "/" });

  return redirect("/");
};
