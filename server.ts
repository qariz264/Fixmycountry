import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import apiApp from './src/server/apiApp.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = 3000;

// Mount shared API & SEO routes (used by both local server and Vercel serverless functions)
app.use(apiApp);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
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
        maxAge: '1h'
      })
    );
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FixMyCountry server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
