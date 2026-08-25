import type { APIRoute } from "astro";
import { getDb } from "../db/client";
import { getSiteUrl } from "../lib/seo";

export const GET: APIRoute = async ({ locals, url }) => {
  const db = getDb(locals);
  if (!db) {
    return new Response("Database connection not available", { status: 500 });
  }

  try {
    const siteUrl = getSiteUrl(locals, url.origin);

    // 1. Fetch universities
    const { results: univs } = await db
      .prepare("SELECT slug FROM universities")
      .all<{ slug: string }>();

    // 2. Fetch courses
    const { results: courses } = await db
      .prepare(`
        SELECT c.slug as courseSlug, u.slug as univSlug 
        FROM courses c 
        JOIN universities u ON c.university_id = u.id
      `)
      .all<{ courseSlug: string; univSlug: string }>();

    // 3. Fetch semesters
    const { results: semesters } = await db
      .prepare(`
        SELECT sem.slug as semSlug, c.slug as courseSlug, u.slug as univSlug 
        FROM semesters sem 
        JOIN courses c ON sem.course_id = c.id
        JOIN universities u ON c.university_id = u.id
      `)
      .all<{ semSlug: string; courseSlug: string; univSlug: string }>();

    // 4. Fetch subjects
    const { results: subjects } = await db
      .prepare(`
        SELECT s.slug as subjSlug, sem.slug as semSlug, c.slug as courseSlug, u.slug as univSlug 
        FROM subjects s 
        JOIN semesters sem ON s.semester_id = sem.id
        JOIN courses c ON sem.course_id = c.id
        JOIN universities u ON c.university_id = u.id
      `)
      .all<{ subjSlug: string; semSlug: string; courseSlug: string; univSlug: string }>();

    // 5. Fetch published resources
    const { results: resources } = await db
      .prepare("SELECT slug FROM resources WHERE is_published = 1")
      .all<{ slug: string }>();

    const staticPages = [
      { path: "", priority: "1.0", changefreq: "daily" },
      { path: "/search", priority: "0.8", changefreq: "daily" },
      { path: "/about", priority: "0.5", changefreq: "monthly" },
      { path: "/contact", priority: "0.5", changefreq: "monthly" },
      { path: "/privacy-policy", priority: "0.3", changefreq: "yearly" },
      { path: "/terms-and-conditions", priority: "0.3", changefreq: "yearly" },
    ];

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

    // Static pages
    for (const page of staticPages) {
      xml += `  <url><loc>${siteUrl}${page.path}</loc><changefreq>${page.changefreq}</changefreq><priority>${page.priority}</priority></url>\n`;
    }

    // Universities
    for (const univ of univs || []) {
      xml += `  <url><loc>${siteUrl}/university/${univ.slug}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>\n`;
    }

    // Courses
    for (const course of courses || []) {
      xml += `  <url><loc>${siteUrl}/university/${course.univSlug}/${course.courseSlug}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>\n`;
    }

    // Semesters
    for (const sem of semesters || []) {
      xml += `  <url><loc>${siteUrl}/university/${sem.univSlug}/${sem.courseSlug}/${sem.semSlug}</loc><changefreq>weekly</changefreq><priority>0.6</priority></url>\n`;
    }

    // Subjects
    for (const subj of subjects || []) {
      xml += `  <url><loc>${siteUrl}/university/${subj.univSlug}/${subj.courseSlug}/${subj.semSlug}/${subj.subjSlug}</loc><changefreq>weekly</changefreq><priority>0.6</priority></url>\n`;
    }

    // Resources
    for (const res of resources || []) {
      xml += `  <url><loc>${siteUrl}/resource/${res.slug}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>\n`;
    }

    xml += `</urlset>`;

    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (e) {
    console.error("Sitemap generation error:", e);
    return new Response("Sitemap generation failed", { status: 500 });
  }
};
