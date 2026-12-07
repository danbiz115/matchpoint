import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base + hash routing: the build works from any path (GitHub Pages included).
export default defineConfig({ base: './', plugins: [react()] });
