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
    console.error("GitHub OAuth error parameter received:", errorParam);
    return redirect(`/login?error=${encodeURIComponent("GitHub authorization was cancelled or failed.")}`);
  }

  if (!code || !state || !storedState || state !== storedState) {
    console.error("GitHub OAuth state validation failed.");
    return redirect(`/login?error=${encodeURIComponent("Invalid OAuth state verification. Please try logging in again.")}`);
  }

  const clientId = getEnvVar("GITHUB_CLIENT_ID", locals);
  const clientSecret = getEnvVar("GITHUB_CLIENT_SECRET", locals);
  const db = getDb(locals);

  if (!clientId || !clientSecret) {
    console.error("GitHub OAuth client credentials missing from environment.");
    return new Response("GitHub OAuth credentials missing on server", { status: 500 });
  }

  if (!db) {
    console.error("Database connection unavailable during OAuth callback.");
    return new Response("Database service unavailable", { status: 500 });
  }

  try {
    const origin = new URL(request.url).origin;
    const redirectUri = `${origin}/api/auth/github/callback`;

    // 1. Exchange authorization code for access token
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri
      })
    });

    if (!tokenResponse.ok) {
      const errText = await tokenResponse.text();
      console.error("GitHub token exchange failed:", tokenResponse.status, errText);
      return redirect(`/login?error=${encodeURIComponent("Failed to exchange token with GitHub.")}`);
    }

    const tokenData = (await tokenResponse.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      console.error("No access token returned by GitHub.");
      return redirect(`/login?error=${encodeURIComponent("GitHub token response invalid.")}`);
    }

    const accessToken = tokenData.access_token;

    // 2. Fetch user profile from GitHub API
    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "User-Agent": "Last-Sem-App",
        "Accept": "application/vnd.github+json"
      }
    });

    if (!userResponse.ok) {
      console.error("GitHub user profile fetch failed:", userResponse.status);
      return redirect(`/login?error=${encodeURIComponent("Failed to fetch GitHub user profile.")}`);
    }

    const githubUser = (await userResponse.json()) as {
      id?: number;
      login?: string;
      name?: string;
      email?: string | null;
      avatar_url?: string;
    };

    if (!githubUser.id || (!githubUser.login && !githubUser.name)) {
      console.error("GitHub user profile incomplete.");
      return redirect(`/login?error=${encodeURIComponent("GitHub profile missing required identity fields.")}`);
    }

    let userEmail = githubUser.email ? githubUser.email.trim().toLowerCase() : "";

    // 3. If primary email is private or not returned, query /user/emails
    if (!userEmail) {
      const emailsResponse = await fetch("https://api.github.com/user/emails", {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "User-Agent": "Last-Sem-App",
          "Accept": "application/vnd.github+json"
        }
      });

      if (emailsResponse.ok) {
        const emails = (await emailsResponse.json()) as Array<{
          email: string;
          primary: boolean;
          verified: boolean;
        }>;

        const primaryEmailObj = emails.find(e => e.primary && e.verified) || emails.find(e => e.verified) || emails[0];
        if (primaryEmailObj?.email) {
          userEmail = primaryEmailObj.email.trim().toLowerCase();
        }
      }
    }

    if (!userEmail) {
      userEmail = `${githubUser.login || githubUser.id}@users.noreply.github.com`;
    }

    const providerUserId = String(githubUser.id);
    const name = githubUser.name || githubUser.login || "GitHub User";
    const avatarUrl = githubUser.avatar_url || null;
    const userId = `github-${providerUserId}`;
    const now = Date.now();

    // 4. Upsert user record in D1 database
    await db.prepare(`
      INSERT INTO users (id, provider, provider_user_id, name, email, avatar_url, created_at, updated_at)
      VALUES (?, 'github', ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET 
        name = excluded.name, 
        email = excluded.email, 
        avatar_url = excluded.avatar_url, 
        updated_at = excluded.updated_at
    `).bind(
      userId,
      providerUserId,
      name,
      userEmail,
      avatarUrl,
      now,
      now
    ).run();

    // 5. Create Session in D1 database
    const sessionId = `sess-${crypto.randomUUID()}`;
    const expiresAt = now + 1000 * 60 * 60 * 24 * 7; // 7 days

    await db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
      .bind(sessionId, userId, expiresAt)
      .run();

    // 6. Set session cookie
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
    console.error("GitHub OAuth callback error:", e);
    return redirect(`/login?error=${encodeURIComponent("An unexpected error occurred during GitHub sign in.")}`);
  }
};
