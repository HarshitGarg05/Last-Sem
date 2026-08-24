import type { APIRoute } from "astro";
import { getDb } from "../db/client";

export const GET: APIRoute = async ({ locals, url }) => {
  const db = getDb(locals);
  if (!db) {
    return new Response("Database connection not available", { status: 500 });
  }

  try {
    // 1. Fetch universities
    const { results: univs } = await db.prepare("SELECT slug FROM universities").all<{ slug: string }>();
    
    // 2. Fetch courses
    const { results: courses } = await db.prepare(`
      SELECT c.slug as courseSlug, u.slug as univSlug 
      FROM courses c 
      JOIN universities u ON c.university_id = u.id
    `).all<{ courseSlug: string; univSlug: string }>();
    
    // 3. Fetch semesters
    const { results: semesters } = await db.prepare(`
      SELECT sem.slug as semSlug, c.slug as courseSlug, u.slug as univSlug 
      FROM semesters sem 
      JOIN courses c ON sem.course_id = c.id
      JOIN universities u ON c.university_id = u.id
    `).all<{ semSlug: string; courseSlug: string; univSlug: string }>();
    
    // 4. Fetch subjects
    const { results: subjects } = await db.prepare(`
      SELECT s.slug as subjSlug, sem.slug as semSlug, c.slug as courseSlug, u.slug as univSlug 
      FROM subjects s 
      JOIN semesters sem ON s.semester_id = sem.id
      JOIN courses c ON sem.course_id = c.id
      JOIN universities u ON c.university_id = u.id
    `).all<{ subjSlug: string; semSlug: string; courseSlug: string; univSlug: string }>();
    
    // 5. Fetch published resources
    const { results: resources } = await db.prepare("SELECT slug FROM resources WHERE is_published = 1").all<{ slug: string }>();

    const origin = url.origin;
    const staticPaths = ["", "/about", "/contact", "/privacy-policy", "/terms-and-conditions", "/search"];

    let xml = `<?xml version="1.0" encoding="UTF-8"?>`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`;

    // Static pages
    for (const path of staticPaths) {
      xml += `<url><loc>${origin}${path}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`;
    }

    // Universities
    for (const univ of univs) {
      xml += `<url><loc>${origin}/university/${univ.slug}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`;
    }

    // Courses
    for (const course of courses) {
      xml += `<url><loc>${origin}/university/${course.univSlug}/${course.courseSlug}</loc><changefreq>weekly</changefreq><priority>0.6</priority></url>`;
    }

    // Semesters
    for (const sem of semesters) {
      xml += `<url><loc>${origin}/university/${sem.univSlug}/${sem.courseSlug}/${sem.semSlug}</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>`;
    }

    // Subjects
    for (const subj of subjects) {
      xml += `<url><loc>${origin}/university/${subj.univSlug}/${subj.courseSlug}/${subj.semSlug}/${subj.subjSlug}</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>`;
    }

    // Resources
    for (const res of resources) {
      xml += `<url><loc>${origin}/resource/${res.slug}</loc><changefreq>weekly</changefreq><priority>0.6</priority></url>`;
    }

    xml += `</urlset>`;

    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml",
        "Cache-Control": "public, max-age=3600"
      }
    });
  } catch (e) {
    console.error("Sitemap generation error:", e);
    return new Response("Sitemap generation failed", { status: 500 });
  }
};
