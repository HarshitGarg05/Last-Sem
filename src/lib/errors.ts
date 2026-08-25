/**
 * Utility to format database & server errors into clean, user-friendly messages.
 * Catches SQLite/Cloudflare D1 constraint errors and translates them into plain text.
 */
export function formatErrorMessage(err: unknown, defaultMsg: string = "Failed to complete operation."): string {
  if (!err) return defaultMsg;
  const rawMsg = typeof err === "string" ? err : (err as any).message || String(err);

  // SQLite / D1 UNIQUE constraint error parsing
  if (
    rawMsg.includes("UNIQUE constraint failed") ||
    rawMsg.includes("SQLITE_CONSTRAINT_UNIQUE") ||
    rawMsg.includes("SQLITE_CONSTRAINT")
  ) {
    if (rawMsg.includes("semesters.course_id") || rawMsg.includes("semesters.slug") || rawMsg.includes("semesters")) {
      return "A semester with this name already exists for the selected course.";
    }
    if (rawMsg.includes("courses.university_id") || rawMsg.includes("courses.slug") || rawMsg.includes("courses")) {
      return "A course with this name already exists for the selected university.";
    }
    if (rawMsg.includes("universities.slug") || rawMsg.includes("universities")) {
      return "A university with this name already exists.";
    }
    if (rawMsg.includes("subjects.semester_id") || rawMsg.includes("subjects.slug") || rawMsg.includes("subjects")) {
      return "A subject with this name already exists for the selected semester.";
    }
    if (rawMsg.includes("resources.slug") || rawMsg.includes("resources")) {
      return "A resource with this title already exists.";
    }
    if (rawMsg.includes("admins.email") || rawMsg.includes("admins")) {
      return "An administrator account with this email address already exists.";
    }
    if (rawMsg.includes("users.email") || rawMsg.includes("users")) {
      return "An account with this email address already exists.";
    }
    return "A duplicate entry already exists with these details.";
  }

  // SQLite / D1 FOREIGN KEY constraint error parsing
  if (rawMsg.includes("FOREIGN KEY constraint failed") || rawMsg.includes("SQLITE_CONSTRAINT_FOREIGNKEY")) {
    return "Operation failed because dependent items exist or referenced item was not found.";
  }

  // Strip raw D1_ERROR boilerplate if present
  if (rawMsg.startsWith("D1_ERROR:")) {
    const parts = rawMsg.split(":");
    if (parts.length > 1 && !parts[1].includes("SQLITE_CONSTRAINT")) {
      return parts[1].trim();
    }
    return defaultMsg;
  }

  return rawMsg || defaultMsg;
}
