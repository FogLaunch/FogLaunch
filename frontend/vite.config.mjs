import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export default defineConfig({
  root: __dirname,
  base: '/',
  publicDir: false,
  plugins: [
    vue({
      template: {
        transformAssetUrls: false,
      },
    }),
  ],
  build: {
    outDir: path.resolve(ROOT, 'web'),
    emptyOutDir: false,
    assetsDir: 'app-assets',
    sourcemap: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        privacy: path.resolve(__dirname, 'privacy/index.html'),
        vault: path.resolve(__dirname, 'vault/index.html'),
        judge: path.resolve(__dirname, 'judge/index.html'),
        notfound: path.resolve(__dirname, '404.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three-webgl';
          if (id.includes('node_modules/vue') || id.includes('node_modules/animejs')) return 'vue-motion';
          return undefined;
        },
      },
    },
  },
});
