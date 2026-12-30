import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 900,
    // Cache the stable Three renderer separately across classroom visits
    // and scene updates. Leave React and its CommonJS dependents together.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/build/')) return 'three';
        }
      }
    },
  },
  server: {
    port: 3000,
    open: true
  }
});
