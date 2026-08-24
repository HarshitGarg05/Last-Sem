import { defineMiddleware } from "astro:middleware";
import { initDatabase, getDb } from "./db/client";

export const onRequest = defineMiddleware(async (context, next) => {
  const db = getDb(context.locals);
  if (db) {
    await initDatabase(db);
  }

  const sessionCookie = context.cookies.get("session_id")?.value;
  context.locals.user = undefined;

  if (sessionCookie && db) {
    try {
      const now = Date.now();
      const sessionData = await db.prepare(`
        SELECT s.id as sessionId, s.expires_at, u.id as userId, u.name, u.email, u.avatar_url
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.id = ? AND s.expires_at > ?
      `).bind(sessionCookie, now).first<{
        sessionId: string;
        expires_at: number;
        userId: string;
        name: string;
        email: string;
        avatar_url: string | null;
      }>();

      if (sessionData) {
        const adminData = await db.prepare("SELECT 1 FROM admins WHERE email = ?").bind(sessionData.email).first();
        const isAdmin = !!adminData;

        context.locals.user = {
          id: sessionData.userId,
          name: sessionData.name,
          email: sessionData.email,
          avatarUrl: sessionData.avatar_url || undefined,
          isAdmin
        };
      }
    } catch (e) {
      console.error("Session verification failed:", e);
    }
  }

  const url = new URL(context.request.url);
  
  // Protect all /admin routes except /admin/login
  if (url.pathname.startsWith("/admin") && url.pathname !== "/admin/login") {
    if (!context.locals.user?.isAdmin) {
      return context.redirect(`/admin/login?returnTo=${encodeURIComponent(url.pathname)}`);
    }
  }

  return next();
});
