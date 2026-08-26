// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  output: 'server',

  devToolbar: {
    enabled: false
  },

  session: false,

  image: {
    service: {
      entrypoint: 'astro/assets/services/noop'
    }
  },

  adapter: cloudflare({
    imageService: 'passthrough',
    platformProxy: {
      enabled: true,
      persist: true
    }
  }),

  server: {
    host: '0.0.0.0',
    port: 4321
  },

  vite: {
    plugins: [tailwindcss()],
    build: {
      minify: 'esbuild',
      cssMinify: true
    },
    optimizeDeps: {
      exclude: ['@astrojs/cloudflare', 'astro']
    },
    server: {
      watch: {
        ignored: ['**/.wrangler/**', '**/.astro/**']
      }
    }
  },

  integrations: [react()]
});