/// <reference types="astro/client" />

type ENV = {
  DB: D1Database;
  BUCKET: R2Bucket;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
};

type Runtime = import("@astrojs/cloudflare").Runtime<ENV>;

declare namespace App {
  interface Locals extends Runtime {
    user?: {
      id: string;
      name: string;
      email: string;
      avatarUrl?: string;
      isAdmin: boolean;
    };
  }
}
