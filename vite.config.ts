import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, Plugin} from 'vite';
import {ROUTE_SEO_META, applyRouteSeoToHtml} from './src/data/seoRoutes';

function seoPrerenderRoutes(): Plugin {
  return {
    name: 'seo-prerender-routes',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexHtmlPath)) return;

      const baseHtml = fs.readFileSync(indexHtmlPath, 'utf-8');

      for (const route of Object.values(ROUTE_SEO_META)) {
        const renderedHtml = applyRouteSeoToHtml(baseHtml, route.path);
        const targetFile =
          route.path === '/'
            ? indexHtmlPath
            : path.join(distDir, `${route.path.replace(/^\//, '')}.html`);

        fs.mkdirSync(path.dirname(targetFile), {recursive: true});
        fs.writeFileSync(targetFile, renderedHtml, 'utf-8');
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), seoPrerenderRoutes()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            'vendor-maps': ['leaflet'],
            'vendor-pdf': ['jspdf']
          }
        }
      }
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
