import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { i18n, jsxImportSource } from './scripts/i18n/vite.mjs';

export default defineConfig({ plugins: [react({ jsxImportSource }), i18n()], worker: { format: 'es' }, server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8000' } } });
