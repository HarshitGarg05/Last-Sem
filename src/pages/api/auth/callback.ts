import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ request, redirect }) => {
  const url = new URL(request.url);
  const provider = (url.searchParams.get("provider") || "google").toLowerCase();
  const returnTo = url.searchParams.get("returnTo") || "/";

  if (provider === "github") {
    return redirect(`/api/auth/github/login?returnTo=${encodeURIComponent(returnTo)}`);
  }

  return redirect(`/api/auth/google/login?returnTo=${encodeURIComponent(returnTo)}`);
};
