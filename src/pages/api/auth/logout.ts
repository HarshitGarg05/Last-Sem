import type { APIRoute } from "astro";

export const POST: APIRoute = async ({ cookies, redirect, locals }) => {
  const db = locals.runtime?.env?.DB;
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
