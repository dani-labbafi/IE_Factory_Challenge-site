import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/IE-Factory-Challenge/' : '/',
  build: { target: 'es2020', sourcemap: false },
});
