import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'web',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8787',
      '/uploads': 'http://localhost:8787',
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // 把 Three.js、React 运行时与通用依赖拆开：Landing 首屏不再被迫下载编辑器/教师端代码
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (!norm.includes('/node_modules/')) return undefined;
          if (/\/node_modules\/three\//.test(norm)) return 'three';
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(norm)) return 'react-vendor';
          return 'vendor';
        },
      },
    },
  },
});
