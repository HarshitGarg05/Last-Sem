-- Local Development Seed Data for Last Sem
-- Run with: npx wrangler d1 execute DB --local --file=scripts/seed-dev.sql

INSERT OR IGNORE INTO admins (id, email, created_at)
VALUES ('admin-root', 'admin@example.com', 1700000000000);

INSERT OR IGNORE INTO universities (id, name, slug, description, logo_url, created_at)
VALUES 
(1, 'Apex State University', 'apex-state-university', 'A public research university offering comprehensive undergraduate and postgraduate degree programs.', 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=128&auto=format&fit=crop&q=80', 1700000000000),
(2, 'Metropolis Technical Institute', 'metropolis-tech', 'Technical institute specializing in engineering, computer science, and applied mathematics.', 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=128&auto=format&fit=crop&q=80', 1700000000000);

INSERT OR IGNORE INTO courses (id, university_id, name, slug, description, created_at)
VALUES
(1, 1, 'Computer Science & Engineering', 'computer-science-engineering', 'Covers programming, software systems, algorithms, and computing hardware.', 1700000000000),
(2, 1, 'Business Administration', 'business-administration', 'Focuses on management, finance, marketing, and business analytics.', 1700000000000),
(3, 2, 'Electrical Engineering', 'electrical-engineering', 'Covers circuits, electromagnetics, electronics, and power systems.', 1700000000000);

INSERT OR IGNORE INTO semesters (id, course_id, name, slug, created_at)
VALUES
(1, 1, 'Semester 1', 'semester-1', 1700000000000),
(2, 1, 'Semester 5', 'semester-5', 1700000000000),
(3, 2, 'Semester 1', 'semester-1', 1700000000000);

INSERT OR IGNORE INTO subjects (id, semester_id, name, slug, description, created_at)
VALUES
(1, 2, 'Database Management Systems', 'dbms', 'Study of relational databases, SQL queries, normalization, transactions, and indexing.', 1700000000000),
(2, 2, 'Operating Systems', 'operating-systems', 'Processes, threads, memory management, file systems, and CPU scheduling.', 1700000000000),
(3, 1, 'Calculus & Linear Algebra', 'calculus-linear-algebra', 'Foundational mathematics including derivatives, integrals, matrices, and vector spaces.', 1700000000000);

INSERT OR IGNORE INTO resources (id, subject_id, title, slug, description, type, is_published, created_at, updated_at)
VALUES
(1, 1, 'DBMS Chapter 1-5 Lecture Notes', 'dbms-chapter-1-5-lecture-notes', 'Hand-written lecture notes covering relational algebra, SQL queries, ER diagrams, and normalization.', 'Notes', 1, 1700000000000, 1700000000000),
(2, 1, 'DBMS 2024 End-Sem Question Paper', 'dbms-2024-end-sem-question-paper', 'Original university question paper from the Spring 2024 End-Semester exam.', 'Previous Year Papers', 1, 1700000000000, 1700000000000),
(3, 2, 'Operating Systems Process Synchronization Notes', 'os-process-sync-notes', 'Study material explaining semaphores, mutexes, and classic process synchronization problems.', 'Notes', 1, 1700000000000, 1700000000000),
(4, 3, 'Calculus Formula Sheet', 'calculus-formula-sheet', 'Formula reference sheet for derivatives, integrals, and vector calculus.', 'Study Material', 1, 1700000000000, 1700000000000);

INSERT OR IGNORE INTO resource_files (id, resource_id, file_name, file_type, file_size, r2_object_key, created_at)
VALUES
(1, 1, 'dbms_notes.pdf', 'application/pdf', 2450000, 'mock_dbms_notes.pdf', 1700000000000),
(2, 2, 'dbms_2024_exam.pdf', 'application/pdf', 123000, 'mock_dbms_2024_exam.pdf', 1700000000000),
(3, 3, 'os_sync_notes.pdf', 'application/pdf', 1850000, 'mock_os_sync_notes.pdf', 1700000000000),
(4, 4, 'calculus_formulas.pdf', 'application/pdf', 450000, 'mock_calculus_formulas.pdf', 1700000000000);
