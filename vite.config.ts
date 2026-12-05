import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const MIME_TYPES: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
};

function createStaticDirHandler(mountPrefix: string, rootDir: string, cacheControl: string) {
  const resolvedRoot = path.resolve(rootDir);

  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url;
    if (!rawUrl || !rawUrl.startsWith(mountPrefix)) {
      next();
      return;
    }

    const pathname = rawUrl.split('?')[0] ?? '';
    let relativePath: string;
    try {
      relativePath = decodeURIComponent(pathname.slice(mountPrefix.length));
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }

    // Deny backups and hidden files (mirroring OpenResty production rules)
    if (
      mountPrefix === '/data/' &&
      (relativePath.startsWith('backups/') ||
        relativePath === 'backups' ||
        relativePath.startsWith('.') ||
        relativePath.includes('/.'))
    ) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }

    const targetPath = path.resolve(resolvedRoot, relativePath);
    if (!targetPath.startsWith(resolvedRoot + path.sep) && targetPath !== resolvedRoot) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    fs.stat(targetPath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.statusCode = 404;
        res.end('Not Found');
        return;
      }

      const ext = path.extname(targetPath).toLowerCase();
      res.statusCode = 200;
      res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
      res.setHeader('Cache-Control', cacheControl);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      const stream = fs.createReadStream(targetPath);
      stream.on('error', () => {
        if (!res.headersSent) {
          res.statusCode = 500;
        }
        res.end();
      });
      stream.pipe(res);
    });
  };
}

function bootlyDataMountPlugin(): Plugin {
  const dataDir = path.resolve(__dirname, 'data');
  const uploadsDir = path.resolve(__dirname, 'uploads');

  return {
    name: 'bootly-data-mount',
    configureServer(server) {
      server.middlewares.use(createStaticDirHandler('/data/', dataDir, 'no-cache, must-revalidate'));
      server.middlewares.use(
        createStaticDirHandler('/uploads/', uploadsDir, 'public, max-age=3600'),
      );

      // Watch data/bootly.json so CLI mutations live-refresh during `vite dev`
      const dataFile = path.join(dataDir, 'bootly.json');
      server.watcher.add(dataFile);
      server.watcher.on('change', (changedPath) => {
        if (path.resolve(changedPath) === path.resolve(dataFile)) {
          server.ws.send({ type: 'custom', event: 'bootly:data-updated' });
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(createStaticDirHandler('/data/', dataDir, 'no-cache, must-revalidate'));
      server.middlewares.use(
        createStaticDirHandler('/uploads/', uploadsDir, 'public, max-age=3600'),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), bootlyDataMountPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          // Extract segment after the last node_modules/ so pnpm peer-dep folder names don't misclassify chunks
          const normalized = id.replace(/\\/g, '/');
          const afterNm = normalized.slice(normalized.lastIndexOf('node_modules/') + 'node_modules/'.length);

          if (
            afterNm.startsWith('react/') ||
            afterNm.startsWith('react-dom/') ||
            afterNm.startsWith('scheduler/') ||
            afterNm.startsWith('zustand/')
          ) {
            return 'vendor-react';
          }
          if (afterNm.startsWith('motion/') || afterNm.startsWith('framer-motion/') || afterNm.startsWith('motion-dom/') || afterNm.startsWith('motion-utils/')) {
            return 'vendor-motion';
          }
          if (afterNm.startsWith('@dnd-kit/')) {
            return 'vendor-dnd';
          }
          if (afterNm.startsWith('lucide-react/') || afterNm.startsWith('@iconify/')) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
});
