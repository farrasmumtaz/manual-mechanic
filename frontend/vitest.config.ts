import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { i18n, jsxImportSource } from './scripts/i18n/vite.mjs';

export default defineConfig({ plugins: [react({ jsxImportSource }), i18n()], test: { environment: 'jsdom', include: ['test/**/*.test.{ts,tsx}'], setupFiles: ['test/setup.ts'], restoreMocks: true } });
