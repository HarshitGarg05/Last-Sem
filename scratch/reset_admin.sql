-- Reset local admin password to valid PBKDF2 hash for AdminPass123
UPDATE admins SET password_hash = 'pbkdf2_sha256$100000$68da45ee0fe5d58c7dc53e7dd1a0a2cc$45cd02444cdce9759957efbe9c30b11e992174316a07e012facb427a2aa6f927' WHERE email = 'support.lastsem@gmail.com';
