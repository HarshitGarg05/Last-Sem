import type { APIRoute } from "astro";
import { getDb } from "../../db/client";

export const GET: APIRoute = async ({ request, redirect, cookies, locals }) => {
  const url = new URL(request.url);
  const provider = url.searchParams.get("provider") || "google";
  const returnToRaw = url.searchParams.get("returnTo") || "/";

  // Open-redirect protection
  const cleanReturnTo = (path: string) => {
    if (path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\")) {
      return path;
    }
    return "/";
  };
  const returnTo = cleanReturnTo(returnToRaw);

  const db = getDb(locals);
  if (!db) {
    return new Response("Database connection not available", { status: 500 });
  }

  // Set mock user data
  let email = `test-${provider}-user@example.com`;
  let name = `Test ${provider === "google" ? "Google" : "GitHub"} Student`;
  let providerUserId = `oauth-mock-${provider}-12345`;
  let avatarUrl = provider === "google"
    ? "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=64&auto=format&fit=crop&q=80"
    : "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=64&auto=format&fit=crop&q=80";

  // Generate stable mock ID
  const userId = `mock-${provider}-${providerUserId}`;
  const now = Date.now();

  try {
    // 1. Create or update user in D1
    await db.prepare(`
      INSERT INTO users (id, provider, provider_user_id, name, email, avatar_url, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, email=excluded.email, avatar_url=excluded.avatar_url, updated_at=excluded.updated_at
    `).bind(
      userId,
      provider,
      providerUserId,
      name,
      email,
      avatarUrl,
      now,
      now
    ).run();

    // 2. Create Session
    const sessionId = `sess-${crypto.randomUUID()}`;
    const expiresAt = now + 1000 * 60 * 60 * 24 * 7; // 7 days
    
    await db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
      .bind(sessionId, userId, expiresAt)
      .run();

    // 3. Set Cookie
    cookies.set("session_id", sessionId, {
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      expires: new Date(expiresAt)
    });

    return redirect(returnTo);
  } catch (e) {
    console.error("OAuth callback processing error:", e);
    return new Response("Authentication failed", { status: 500 });
  }
};
