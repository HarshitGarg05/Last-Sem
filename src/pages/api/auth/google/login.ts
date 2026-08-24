import type { APIRoute } from "astro";
import { getEnvVar } from "../../../../db/client";

export const GET: APIRoute = async ({ request, redirect, cookies, locals }) => {
  const url = new URL(request.url);
  const returnToRaw = url.searchParams.get("returnTo") || "/";

  // Clean returnTo path
  const returnTo = returnToRaw.startsWith("/") && !returnToRaw.startsWith("//") ? returnToRaw : "/";

  const clientId = getEnvVar("GOOGLE_CLIENT_ID", locals);
  if (!clientId) {
    console.error("Google OAuth error: GOOGLE_CLIENT_ID environment variable is missing.");
    return new Response("Google OAuth client configuration missing", { status: 500 });
  }

  // Generate state for CSRF protection
  const state = crypto.randomUUID();

  // Set short-lived state and returnTo cookies
  cookies.set("oauth_state", state, {
    path: "/",
    httpOnly: true,
    secure: false, // local dev http
    sameSite: "lax",
    maxAge: 600 // 10 minutes
  });

  cookies.set("oauth_return_to", returnTo, {
    path: "/",
    httpOnly: true,
    secure: false, // local dev http
    sameSite: "lax",
    maxAge: 600
  });

  const origin = new URL(request.url).origin;
  const redirectUri = `${origin}/api/auth/google/callback`;

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  return redirect(authUrl.toString());
};
