import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { env } from "cloudflare:workers";

let isInitialized = false;

export function getDb(locals?: any): D1Database | null {
  try {
    if (env && (env as any).DB) {
      return (env as any).DB as D1Database;
    }
  } catch (e) {}

  if (locals) {
    try {
      const db =
        (locals as any).cloudflare?.env?.DB ||
        (locals as any).env?.DB ||
        (locals as any).runtime?.env?.DB;
      if (db) return db as D1Database;
    } catch (e) {}
  }
  return null;
}

export function getBucket(locals?: any): R2Bucket | null {
  try {
    if (env && (env as any).BUCKET) {
      return (env as any).BUCKET as R2Bucket;
    }
    if (env && (env as any).MEDIA) {
      return (env as any).MEDIA as R2Bucket;
    }
  } catch (e) {}

  if (locals) {
    try {
      const bucket =
        (locals as any).cloudflare?.env?.BUCKET ||
        (locals as any).cloudflare?.env?.MEDIA ||
        (locals as any).env?.BUCKET ||
        (locals as any).env?.MEDIA ||
        (locals as any).runtime?.env?.BUCKET ||
        (locals as any).runtime?.env?.MEDIA;
      if (bucket) return bucket as R2Bucket;
    } catch (e) {}
  }
  return null;
}

export function getEnvVar(key: string, locals?: any): string | undefined {
  let raw: any = undefined;

  try {
    if (env && (env as any)[key]) {
      raw = (env as any)[key];
    }
  } catch (e) {}

  if (!raw && locals) {
    try {
      raw =
        (locals as any).cloudflare?.env?.[key] ||
        (locals as any).env?.[key] ||
        (locals as any).runtime?.env?.[key];
    } catch (e) {}
  }

  if (!raw) {
    try {
      if (typeof process !== "undefined" && process.env?.[key]) {
        raw = process.env[key];
      }
    } catch (e) {}
  }

  if (!raw) {
    try {
      if (import.meta && (import.meta as any).env?.[key]) {
        raw = (import.meta as any).env[key];
      }
    } catch (e) {}
  }

  if (typeof raw === "string") {
    return raw.trim().replace(/^["']|["']$/g, "");
  }

  return undefined;
}

export async function initDatabase(db: D1Database | null) {
  if (!db || isInitialized) return;
  try {
    const statements = [
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        provider_user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        avatar_url TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS admins (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT,
        created_at INTEGER NOT NULL
      );`,
      `ALTER TABLE admins ADD COLUMN password_hash TEXT;`,
      `UPDATE admins SET password_hash = '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918' WHERE email = 'support.lastsem@gmail.com' AND (password_hash IS NULL OR password_hash = '');`,
      `INSERT OR IGNORE INTO admins (id, email, password_hash, created_at) VALUES ('admin-support', 'support.lastsem@gmail.com', '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', ${Date.now()});`,
      `CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS universities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL,
        logo_url TEXT,
        created_at INTEGER NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS courses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE(university_id, slug)
      );`,
      `CREATE TABLE IF NOT EXISTS semesters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE(course_id, slug)
      );`,
      `CREATE TABLE IF NOT EXISTS subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE(semester_id, slug)
      );`,
      `CREATE TABLE IF NOT EXISTS resources (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL,
        type TEXT NOT NULL,
        is_published INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS resource_files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
        file_name TEXT NOT NULL,
        file_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        r2_object_key TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_courses_university ON courses(university_id);`,
      `CREATE INDEX IF NOT EXISTS idx_semesters_course ON semesters(course_id);`,
      `CREATE INDEX IF NOT EXISTS idx_subjects_semester ON subjects(semester_id);`,
      `CREATE INDEX IF NOT EXISTS idx_resources_subject ON resources(subject_id);`,
      `CREATE INDEX IF NOT EXISTS idx_resource_files_resource ON resource_files(resource_id);`
    ];

    for (const sql of statements) {
      try {
        await db.prepare(sql).run();
      } catch (err) {
        // Ignore duplicate column errors during ALTER TABLE migration
      }
    }
    isInitialized = true;
  } catch (e) {
    console.error("D1 initialization failed:", e);
  }
}
