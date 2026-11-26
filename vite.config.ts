import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' = relative Pfade: funktioniert unter https://USER.github.io/REPO/, auf User-Seiten und eigener Domain.
// Optional überschreibbar: VITE_BASE=/REPO/ npm run build
export default defineConfig({ base: process.env.VITE_BASE ?? './', plugins: [react()], test: { environment: 'node' } });
