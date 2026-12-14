import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import apiApp from './src/server/apiApp.js';
import { applyRouteSeoToHtml, normalizePathname } from './src/data/seoRoutes.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = 3000;

// Enforce canonical www host in production behind proxies when using fixmycountry.co.ke apex
app.use((req, res, next) => {
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const hostname = rawHost.split(':')[0];
  if (hostname === 'fixmycountry.co.ke') {
    return res.redirect(301, `https://www.fixmycountry.co.ke${req.originalUrl}`);
  }
  next();
});

// Mount shared API & SEO routes (used by both local server and Vercel serverless functions)
app.use(apiApp);

function isHtmlPageRequest(req: express.Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const reqPath = (req.originalUrl || req.path || '/').split('?')[0];
  if (/^\/(api|assets|@|src|node_modules)\b/.test(reqPath)) return false;
  if (path.extname(reqPath)) return false;
  return Boolean(req.accepts('html'));
}

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom'
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (!isHtmlPageRequest(req)) {
        return next();
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const seoHtml = applyRouteSeoToHtml(transformed, req.originalUrl);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(seoHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true
      })
    );
    app.use(
      express.static(distPath, {
        extensions: ['html'],
        maxAge: '1h'
      })
    );
    app.get('*', (req, res) => {
      const normalized = normalizePathname(req.originalUrl || req.path);
      const routeFile =
        normalized === '/'
          ? path.join(distPath, 'index.html')
          : path.join(distPath, `${normalized.replace(/^\//, '')}.html`);

      res.setHeader('Cache-Control', 'no-cache');
      if (fs.existsSync(routeFile)) {
        return res.sendFile(routeFile);
      }

      const fallbackIndexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(fallbackIndexPath)) {
        const rawHtml = fs.readFileSync(fallbackIndexPath, 'utf-8');
        return res
          .status(200)
          .set({ 'Content-Type': 'text/html; charset=utf-8' })
          .send(applyRouteSeoToHtml(rawHtml, normalized));
      }
      res.status(404).send('Not Found');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FixMyCountry server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
