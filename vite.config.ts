import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { buildVersion } from './build-version.mjs';

export default defineConfig({
  root: 'app',
  // relative asset paths so the build works at https://<user>.github.io/frs-auto-planner/
  base: './',
  plugins: [react()],
  define: { __BUILD_VERSION__: JSON.stringify(buildVersion()) },
  server: { fs: { allow: ['..'] } },
  build: { outDir: '../dist', emptyOutDir: true },
  test: { root: '.', include: ['shared/**/*.test.ts', 'runtime/**/*.test.ts'] },
} as never);
