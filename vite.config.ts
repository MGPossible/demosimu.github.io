import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' = relative Pfade: funktioniert unter https://USER.github.io/REPO/, auf Benutzerseiten und eigener Domain.
export default defineConfig({ base: './', plugins: [react()], test: { environment: 'node' } });
