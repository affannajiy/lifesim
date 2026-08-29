import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/*
 * GitHub Pages serves a project site from /<repo>/, not the domain root, so a
 * built bundle needs that prefix on every asset URL. Only the build takes it —
 * `npm run dev` stays at /. Rename this if the repository is renamed.
 */
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/lifesim/' : '/',
  plugins: [react(), tailwindcss()],
  test: {
    // The engine is pure TypeScript, so the default test environment is Node.
    // UI tests opt into jsdom per-file with a `@vitest-environment` comment.
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
}));
