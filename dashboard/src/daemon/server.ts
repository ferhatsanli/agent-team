import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import type { ServerMessage } from '../shared/events.js';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.jsonl': 'application/x-ndjson',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
};

export interface Server {
  broadcast(msg: ServerMessage): void;
  close(): Promise<void>;
  port: number;
}

/**
 * Only this machine's own page may talk to the daemon. A Host check stops DNS
 * rebinding (another site's name pointed at 127.0.0.1); an Origin check stops
 * any other web page from opening the websocket, because browsers let pages
 * connect to ws://127.0.0.1 across origins. Clients without an Origin (not a
 * browser) can already read the transcripts themselves, so they are allowed.
 */
export function isLocalHost(host: string | undefined, port: number): boolean {
  return host === `127.0.0.1:${port}` || host === `localhost:${port}`;
}
export function isLocalOrigin(origin: string | undefined, port: number): boolean {
  return origin === undefined || origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`;
}

/**
 * Serves the built front end and a websocket on one port, bound to loopback.
 * `/packs/*` is served from `packsDir` (art packs live outside the build, so
 * they can be swapped or licensed separately); it 404s if that directory is
 * missing.
 */
export function startServer(opts: {
  port: number;
  webDir: string;
  packsDir?: string;
  /** Sent to each client on connect, in order. */
  snapshot: () => ServerMessage | ServerMessage[];
}): Promise<Server> {
  const webRoot = path.resolve(opts.webDir);
  const packsRoot = opts.packsDir ? path.resolve(opts.packsDir) : undefined;

  let port = opts.port;
  const httpServer = http.createServer((req, res) => {
    if (!isLocalHost(req.headers.host, port)) {
      res.writeHead(403).end();
      return;
    }
    const url = new URL(req.url ?? '/', 'http://localhost');
    let rel: string;
    try {
      rel = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (rel.includes('\0')) {
      res.writeHead(400).end();
      return;
    }
    let root = webRoot;
    if (rel.startsWith('/packs/')) {
      rel = rel.slice('/packs'.length);
      if (!packsRoot) {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
        return;
      }
      root = packsRoot;
    }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(root, '.' + rel);
    if (!file.startsWith(root + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
        return;
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
      res.end(data);
    });
  });

  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    verifyClient: ({ req }: { req: http.IncomingMessage }) => isLocalHost(req.headers.host, port) && isLocalOrigin(req.headers.origin, port),
  });
  wss.on('connection', (ws) => {
    const first = opts.snapshot();
    for (const msg of Array.isArray(first) ? first : [first]) ws.send(JSON.stringify(msg));
  });

  const broadcast = (msg: ServerMessage) => {
    const data = JSON.stringify(msg);
    for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(data);
  };

  return new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(opts.port, '127.0.0.1', () => {
      const addr = httpServer.address();
      port = typeof addr === 'object' && addr ? addr.port : opts.port;
      resolve({
        broadcast,
        port,
        close: () =>
          new Promise((done) => {
            for (const c of wss.clients) c.terminate();
            wss.close();
            httpServer.close(() => done());
          }),
      });
    });
  });
}
