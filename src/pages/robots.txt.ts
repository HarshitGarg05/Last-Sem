import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ url }) => {
  const robots = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/*
Disallow: /api/auth/*
Disallow: /api/resources/*/download

Sitemap: ${url.origin}/sitemap.xml
`;

  return new Response(robots, {
    headers: {
      "Content-Type": "text/plain",
      "Cache-Control": "public, max-age=86400"
    }
  });
};
