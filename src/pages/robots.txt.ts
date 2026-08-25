import type { APIRoute } from "astro";
import { getSiteUrl } from "../lib/seo";

export const GET: APIRoute = async ({ locals, url }) => {
  const siteUrl = getSiteUrl(locals, url.origin);

  const robots = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/*
Disallow: /api/auth/*
Disallow: /api/resources/*/download

Sitemap: ${siteUrl}/sitemap.xml
`;

  return new Response(robots, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
};
