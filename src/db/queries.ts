import type { D1Database } from "@cloudflare/workers-types";
import { getDb } from "./client";

export async function getUniversities(locals?: any) {
  const db = getDb(locals);
  if (!db) return [];
  try {
    const { results } = await db.prepare(
      "SELECT id, name, slug, description, logo_url, created_at FROM universities ORDER BY name ASC"
    ).all<any>();
    return results || [];
  } catch (e) {
    console.error("getUniversities failed:", e);
    return [];
  }
}

export async function getUniversityBySlug(slug: string, locals?: any) {
  const db = getDb(locals);
  if (!db) return null;
  try {
    return await db.prepare("SELECT * FROM universities WHERE slug = ?").bind(slug).first<any>();
  } catch (e) {
    console.error("getUniversityBySlug failed:", e);
    return null;
  }
}

export async function getCoursesByUniversity(universityId: number, locals?: any) {
  const db = getDb(locals);
  if (!db) return [];
  try {
    const { results } = await db.prepare(
      "SELECT * FROM courses WHERE university_id = ? ORDER BY name ASC"
    ).bind(universityId).all<any>();
    return results || [];
  } catch (e) {
    console.error("getCoursesByUniversity failed:", e);
    return [];
  }
}

export async function getCourseBySlug(universityId: number, slug: string, locals?: any) {
  const db = getDb(locals);
  if (!db) return null;
  try {
    return await db.prepare("SELECT * FROM courses WHERE university_id = ? AND slug = ?")
      .bind(universityId, slug)
      .first<any>();
  } catch (e) {
    console.error("getCourseBySlug failed:", e);
    return null;
  }
}

export async function getSemestersByCourse(courseId: number, locals?: any) {
  const db = getDb(locals);
  if (!db) return [];
  try {
    const { results } = await db.prepare(
      "SELECT * FROM semesters WHERE course_id = ? ORDER BY name ASC"
    ).bind(courseId).all<any>();
    return results || [];
  } catch (e) {
    console.error("getSemestersByCourse failed:", e);
    return [];
  }
}

export async function getSemesterBySlug(courseId: number, slug: string, locals?: any) {
  const db = getDb(locals);
  if (!db) return null;
  try {
    return await db.prepare("SELECT * FROM semesters WHERE course_id = ? AND slug = ?")
      .bind(courseId, slug)
      .first<any>();
  } catch (e) {
    console.error("getSemesterBySlug failed:", e);
    return null;
  }
}

export async function getSubjectsBySemester(semesterId: number, locals?: any) {
  const db = getDb(locals);
  if (!db) return [];
  try {
    const { results } = await db.prepare(
      "SELECT * FROM subjects WHERE semester_id = ? ORDER BY name ASC"
    ).bind(semesterId).all<any>();
    return results || [];
  } catch (e) {
    console.error("getSubjectsBySemester failed:", e);
    return [];
  }
}

export async function getSubjectBySlug(semesterId: number, slug: string, locals?: any) {
  const db = getDb(locals);
  if (!db) return null;
  try {
    return await db.prepare("SELECT * FROM subjects WHERE semester_id = ? AND slug = ?")
      .bind(semesterId, slug)
      .first<any>();
  } catch (e) {
    console.error("getSubjectBySlug failed:", e);
    return null;
  }
}

export async function getResourcesBySubject(subjectId: number, locals?: any) {
  const db = getDb(locals);
  if (!db) return [];
  try {
    const { results } = await db.prepare(`
      SELECT r.id, r.title, r.slug as resourceSlug, r.type, r.description, r.created_at
      FROM resources r
      WHERE r.subject_id = ? AND r.is_published = 1
      ORDER BY r.created_at DESC
    `).bind(subjectId).all<any>();
    return results || [];
  } catch (e) {
    console.error("getResourcesBySubject failed:", e);
    return [];
  }
}

export async function getResourceBySlug(slug: string, locals?: any) {
  const db = getDb(locals);
  if (!db) return null;
  try {
    const resource = await db.prepare("SELECT * FROM resources WHERE slug = ?").bind(slug).first<any>();
    if (!resource) return null;

    const fileInfo = await db.prepare("SELECT * FROM resource_files WHERE resource_id = ?").bind(resource.id).first<any>();

    const context = await db.prepare(`
      SELECT s.name as subjectName, s.slug as subjectSlug,
             sem.name as semesterName, sem.slug as semesterSlug,
             c.name as courseName, c.slug as courseSlug,
             u.name as universityName, u.slug as universitySlug
      FROM subjects s
      JOIN semesters sem ON s.semester_id = sem.id
      JOIN courses c ON sem.course_id = c.id
      JOIN universities u ON c.university_id = u.id
      WHERE s.id = ?
    `).bind(resource.subject_id).first<any>();

    return { resource, fileInfo, context };
  } catch (e) {
    console.error("getResourceBySlug failed:", e);
    return null;
  }
}

export async function searchResources(options: { query?: string; type?: string; universitySlug?: string }, locals?: any) {
  const db = getDb(locals);
  if (!db) return [];
  try {
    let sql = `
      SELECT r.id, r.title, r.slug as resourceSlug, r.type, r.description,
             s.name as subjectName,
             u.name as universityName, u.slug as universitySlug
      FROM resources r
      JOIN subjects s ON r.subject_id = s.id
      JOIN semesters sem ON s.semester_id = sem.id
      JOIN courses c ON sem.course_id = c.id
      JOIN universities u ON c.university_id = u.id
      WHERE r.is_published = 1
    `;
    const params: any[] = [];

    if (options.query) {
      sql += ` AND (r.title LIKE ? OR r.description LIKE ? OR s.name LIKE ? OR u.name LIKE ?)`;
      const pattern = `%${options.query}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    if (options.type) {
      sql += ` AND r.type = ?`;
      params.push(options.type);
    }

    if (options.universitySlug) {
      sql += ` AND u.slug = ?`;
      params.push(options.universitySlug);
    }

    sql += ` ORDER BY r.created_at DESC LIMIT 50`;

    const stmt = db.prepare(sql);
    const { results } = params.length > 0 ? await stmt.bind(...params).all<any>() : await stmt.all<any>();
    return results || [];
  } catch (e) {
    console.error("searchResources failed:", e);
    return [];
  }
}

export async function getRecentResources(limit = 5, locals?: any) {
  const db = getDb(locals);
  if (!db) return [];
  try {
    const { results } = await db.prepare(`
      SELECT r.title, r.slug as resourceSlug, r.type, r.created_at,
             s.name as subjectName, s.slug as subjectSlug,
             sem.slug as semesterSlug,
             c.slug as courseSlug,
             u.name as universityName, u.slug as universitySlug
      FROM resources r
      JOIN subjects s ON r.subject_id = s.id
      JOIN semesters sem ON s.semester_id = sem.id
      JOIN courses c ON sem.course_id = c.id
      JOIN universities u ON c.university_id = u.id
      WHERE r.is_published = 1
      ORDER BY r.created_at DESC
      LIMIT ?
    `).bind(limit).all<any>();
    return results || [];
  } catch (e) {
    console.error("getRecentResources failed:", e);
    return [];
  }
}

export async function getPopularSubjects(limit = 6, locals?: any) {
  const db = getDb(locals);
  if (!db) return [];
  try {
    const { results } = await db.prepare(`
      SELECT s.name, s.slug, count(r.id) as resource_count,
             sem.slug as semesterSlug,
             c.slug as courseSlug,
             u.slug as universitySlug
      FROM subjects s
      JOIN semesters sem ON s.semester_id = sem.id
      JOIN courses c ON sem.course_id = c.id
      JOIN universities u ON c.university_id = u.id
      LEFT JOIN resources r ON r.subject_id = s.id AND r.is_published = 1
      GROUP BY s.id
      ORDER BY resource_count DESC
      LIMIT ?
    `).bind(limit).all<any>();
    return results || [];
  } catch (e) {
    console.error("getPopularSubjects failed:", e);
    return [];
  }
}
