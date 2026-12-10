import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset URLs also work when GitHub Pages serves the project from a subpath.
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
        },
      },
    },
  },
});
