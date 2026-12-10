import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  // Keep local development at / and build with the repository path for GitHub Pages.
  base: command === 'serve' ? '/' : '/musasu-game/',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
        },
      },
    },
  },
}));
