import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Scoped to frontend/**/__tests__/** per task 0 of the
// email-verification-banner-sync bugfix spec. This is a standalone Vitest
// project for the plain JS/JSX sources under frontend/ (which have no
// bundler of their own — the app is built by the Vite project in
// ../ecopulse). It does NOT touch the existing `npm test` (node --test)
// script, which continues to run hooks/__tests__/settlementSocket.test.js.
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Some pages import ethers, which is installed with the app in ../ecopulse.
    alias: { ethers: fileURLToPath(new URL('../ecopulse/node_modules/ethers', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.js'],
    include: ['**/__tests__/**/*.test.{js,jsx}'],
    // hooks/__tests__/settlementSocket.test.js is a node:test suite (run via
    // the existing `npm test` script), not a Vitest suite — exclude it here
    // so the two test runners stay independent.
    exclude: ['**/node_modules/**', 'hooks/__tests__/settlementSocket.test.js'],
    globals: true,
  },
});
