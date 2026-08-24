import type { APIRoute } from "astro";
import { getDb, getEnvVar } from "../../../../db/client";

export const GET: APIRoute = async ({ request, redirect, cookies, locals }) => {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  const storedState = cookies.get("oauth_state")?.value;
  const storedReturnTo = cookies.get("oauth_return_to")?.value || "/";

  // Clean state cookies
  cookies.delete("oauth_state", { path: "/" });
  cookies.delete("oauth_return_to", { path: "/" });

  if (errorParam) {
    console.error("Google OAuth error parameter received:", errorParam);
    return redirect(`/login?error=${encodeURIComponent("Google authorization was cancelled or failed.")}`);
  }

  if (!code || !state || !storedState || state !== storedState) {
    console.error("Google OAuth state validation failed.");
    return redirect(`/login?error=${encodeURIComponent("Invalid OAuth state verification. Please try logging in again.")}`);
  }

  const clientId = getEnvVar("GOOGLE_CLIENT_ID", locals);
  const clientSecret = getEnvVar("GOOGLE_CLIENT_SECRET", locals);
  const db = getDb(locals);

  if (!clientId || !clientSecret) {
    console.error("Google OAuth client credentials missing from environment.");
    return new Response("Google OAuth credentials missing on server", { status: 500 });
  }

  if (!db) {
    console.error("Database connection unavailable during OAuth callback.");
    return new Response("Database service unavailable", { status: 500 });
  }

  try {
    const origin = new URL(request.url).origin;
    const redirectUri = `${origin}/api/auth/google/callback`;

    // 1. Exchange authorization code for tokens
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      }).toString()
    });

    if (!tokenResponse.ok) {
      const errText = await tokenResponse.text();
      console.error("Google token exchange failed:", tokenResponse.status, errText);
      return redirect(`/login?error=${encodeURIComponent("Failed to exchange token with Google.")}`);
    }

    const tokenData = (await tokenResponse.json()) as { access_token?: string; id_token?: string };
    if (!tokenData.access_token) {
      console.error("No access token returned by Google.");
      return redirect(`/login?error=${encodeURIComponent("Google token response invalid.")}`);
    }

    // 2. Fetch user identity from Google UserInfo endpoint
    const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`
      }
    });

    if (!userInfoResponse.ok) {
      console.error("Google userinfo fetch failed:", userInfoResponse.status);
      return redirect(`/login?error=${encodeURIComponent("Failed to fetch Google user profile.")}`);
    }

    const userInfo = (await userInfoResponse.json()) as {
      sub?: string;
      name?: string;
      email?: string;
      picture?: string;
    };

    if (!userInfo.sub || !userInfo.email) {
      console.error("Google userinfo incomplete.");
      return redirect(`/login?error=${encodeURIComponent("Google profile missing required identity fields.")}`);
    }

    const providerUserId = userInfo.sub;
    const email = userInfo.email.trim().toLowerCase();
    const name = userInfo.name || email.split("@")[0];
    const avatarUrl = userInfo.picture || null;
    const userId = `google-${providerUserId}`;
    const now = Date.now();

    // 3. Upsert user record in D1 database
    await db.prepare(`
      INSERT INTO users (id, provider, provider_user_id, name, email, avatar_url, created_at, updated_at)
      VALUES (?, 'google', ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET 
        name = excluded.name, 
        email = excluded.email, 
        avatar_url = excluded.avatar_url, 
        updated_at = excluded.updated_at
    `).bind(
      userId,
      providerUserId,
      name,
      email,
      avatarUrl,
      now,
      now
    ).run();

    // 4. Create Session in D1 database
    const sessionId = `sess-${crypto.randomUUID()}`;
    const expiresAt = now + 1000 * 60 * 60 * 24 * 7; // 7 days

    await db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
      .bind(sessionId, userId, expiresAt)
      .run();

    // 5. Set session cookie
    cookies.set("session_id", sessionId, {
      path: "/",
      httpOnly: true,
      secure: false, // local dev http
      sameSite: "lax",
      expires: new Date(expiresAt)
    });

    const returnTo = storedReturnTo.startsWith("/") && !storedReturnTo.startsWith("//") ? storedReturnTo : "/";
    return redirect(returnTo);

  } catch (e: any) {
    console.error("Google OAuth callback error:", e);
    return redirect(`/login?error=${encodeURIComponent("An unexpected error occurred during Google sign in.")}`);
  }
};
