import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import apiApp from './src/server/apiApp.js';

const app = express();
const PORT = 3000;

// Mount shared API routes (used by both local server and Vercel serverless functions)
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
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FixMyCountry server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
