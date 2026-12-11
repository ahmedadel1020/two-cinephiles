import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { RedisClusterAdapter, type ClusterAdapter } from './cluster.js';
import { Matchmaker } from './matchmaker.js';
import { IpConnectionTracker } from './rateLimit.js';
import { createModerationStore, hashIp, type ModerationStore } from './store.js';

export interface ServerConfig {
  port?: number;
  host?: string;
  redisUrl?: string;
  cluster?: ClusterAdapter;
  ipHashSecret?: string;
  trustProxy?: boolean;
  maxConnsPerIp?: number;
  maxGlobalConns?: number;
  heartbeatIntervalMs?: number;
  reconnectGraceMs?: number;
  onlineBroadcastIntervalMs?: number;
  publicDir?: string;
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const VALID_BROWSER_ID = /^[a-zA-Z0-9_-]{8,64}$/;

function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function getClientIp(req: http.IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const cfIp = req.headers['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
    const trueClientIp = req.headers['true-client-ip'];
    if (typeof trueClientIp === 'string' && trueClientIp.trim()) return trueClientIp.trim();
    const flyIp = req.headers['fly-client-ip'];
    if (typeof flyIp === 'string' && flyIp.trim()) return flyIp.trim();
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      return xff.split(',')[0].trim();
    }
  }
  return req.socket.remoteAddress ?? '0.0.0.0';
}

function getClientCountry(req: http.IncomingMessage): string {
  const cfCountry = req.headers['cf-ipcountry'];
  if (typeof cfCountry === 'string' && /^[A-Z]{2}$/.test(cfCountry) && cfCountry !== 'XX' && cfCountry !== 'T1') {
    return cfCountry;
  }
  const vercelCountry = req.headers['x-vercel-ip-country'];
  if (typeof vercelCountry === 'string' && /^[A-Z]{2}$/.test(vercelCountry) && vercelCountry !== 'XX') {
    return vercelCountry;
  }
  return 'FILM';
}

export function createAppServer(config: ServerConfig = {}) {
  const dirname = path.dirname(fileURLToPath(import.meta.url));
  const publicDir = config.publicDir ?? path.resolve(dirname, '../../public');
  const flagsDir = path.resolve(dirname, '../../node_modules/flag-icons/flags/1x1');
  const trustProxy =
    config.trustProxy ??
    (process.env.TRUST_PROXY === '0'
      ? false
      : process.env.TRUST_PROXY === '1' ||
        process.env.RENDER === 'true' ||
        Boolean(process.env.FLY_APP_NAME));
  const ipHashSecret = config.ipHashSecret ?? process.env.IP_HASH_SECRET ?? 'dev-ephemeral-secret';
  const maxConnsPerIp = config.maxConnsPerIp ?? Number(process.env.MAX_CONNS_PER_IP ?? 25);
  const maxGlobalConns = config.maxGlobalConns ?? Number(process.env.MAX_GLOBAL_CONNECTIONS ?? 10_000);
  const heartbeatIntervalMs = config.heartbeatIntervalMs ?? 25_000;

  const redisUrl = config.redisUrl ?? process.env.REDIS_URL;
  const cluster: ClusterAdapter | undefined =
    config.cluster ?? (redisUrl && redisUrl.trim() ? new RedisClusterAdapter(redisUrl.trim()) : undefined);
  const store: ModerationStore = createModerationStore(redisUrl);
  const matchmaker = new Matchmaker({
    store,
    cluster,
    reconnectGraceMs: config.reconnectGraceMs,
    onlineBroadcastIntervalMs: config.onlineBroadcastIntervalMs,
  });
  const ipTracker = new IpConnectionTracker(maxConnsPerIp);

  // Cache static files in memory with ETag for fast serving and instant deploy updates
  const staticCache = new Map<string, { body: Buffer; contentType: string; etag: string }>();

  async function readFlagSvg(cc: string): Promise<Buffer | null> {
    const cacheKey = `flag:${cc}`;
    const cached = staticCache.get(cacheKey);
    if (cached) return cached.body;
    const flagPath = path.resolve(flagsDir, `${cc}.svg`);
    if (!flagPath.startsWith(flagsDir)) return null;
    try {
      const body = await fs.readFile(flagPath);
      staticCache.set(cacheKey, { body, contentType: 'image/svg+xml', etag: `"flag-${cc}"` });
      return body;
    } catch {
      return null;
    }
  }

  async function readStatic(
    relPath: string,
  ): Promise<{ body: Buffer; contentType: string; etag: string } | null> {
    const cached = staticCache.get(relPath);
    if (cached && process.env.NODE_ENV === 'production') {
      return cached;
    }
    const resolved = path.resolve(publicDir, relPath);
    if (!resolved.startsWith(path.resolve(publicDir))) {
      return null;
    }
    try {
      const body = await fs.readFile(resolved);
      const ext = path.extname(resolved);
      const etag = `"${crypto.createHash('sha1').update(body).digest('hex').slice(0, 16)}"`;
      const entry = { body, contentType: MIME_TYPES[ext] ?? 'application/octet-stream', etag };
      staticCache.set(relPath, entry);
      return entry;
    } catch {
      return null;
    }
  }

  const httpServer = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = url.pathname;
    const routeParam = url.searchParams.get('route');

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');

    if (pathname === '/health' || routeParam === 'health') {
      const mem = process.memoryUsage();
      const metrics = matchmaker.getMetrics();
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(
        JSON.stringify({
          status: 'ok',
          ...metrics,
          rssMb: Math.round(mem.rss / 1048576),
          heapUsedMb: Math.round(mem.heapUsed / 1048576),
          uptimeSec: Math.round(process.uptime()),
        }),
      );
      return;
    }

    if (pathname === '/online' || routeParam === 'online') {
      const onlineCount = await matchmaker.getGlobalOnlineCount();
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(
        JSON.stringify({
          o: onlineCount,
          me: getClientCountry(req),
        }),
      );
      return;
    }

    if (pathname === '/metrics' || routeParam === 'metrics') {
      const stats = await store.getStats();
      const mem = process.memoryUsage();
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(
        JSON.stringify({
          ...matchmaker.getMetrics(),
          ...stats,
          rssMb: Math.round(mem.rss / 1048576),
          heapUsedMb: Math.round(mem.heapUsed / 1048576),
        }),
      );
      return;
    }

    const flagMatch = /^\/flags\/([a-z]{2})\.svg$/.exec(pathname);
    if (flagMatch) {
      const svg = await readFlagSvg(flagMatch[1]);
      if (svg) {
        res.writeHead(200, {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'public, max-age=31536000, immutable',
        });
        res.end(svg);
        return;
      }
    }

    const fileMap: Record<string, string> = {
      '/': 'index.html',
      '/privacy': 'privacy.html',
      '/styles.css': 'styles.css',
      '/app.js': 'app.js',
      '/icon.svg': 'icon.svg',
    };

    const target = fileMap[pathname];
    if (target) {
      const asset = await readStatic(target);
      if (asset) {
        if (req.headers['if-none-match'] === asset.etag) {
          res.writeHead(304, {
            ETag: asset.etag,
            'Cache-Control': 'no-cache',
          });
          res.end();
          return;
        }
        res.writeHead(200, {
          'Content-Type': asset.contentType,
          ETag: asset.etag,
          'Cache-Control': 'no-cache',
        });
        res.end(asset.body);
        return;
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  });

  const wss = new WebSocketServer({
    noServer: true,
    perMessageDeflate: false, // Prevents ~250KB zlib context per socket at 5,000+ scale
    maxPayload: 4096, // 4 KB max frame size
    clientTracking: false,
  });

  const ipHashesBySocket = new WeakMap<WebSocket, string>();

  httpServer.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/ws' && url.pathname !== '/api/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    if (matchmaker.getMetrics().onlineConnections >= maxGlobalConns) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
      socket.destroy();
      return;
    }

    const ip = getClientIp(req, trustProxy);
    const ipHash = hashIp(ip, ipHashSecret);

    if (!ipTracker.tryAcquire(ipHash)) {
      socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      ipHashesBySocket.set(ws, ipHash);
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', async (ws: WebSocket, req: http.IncomingMessage) => {
    const ipHash = ipHashesBySocket.get(ws) ?? 'unknown';
    let released = false;
    const releaseIp = () => {
      if (!released) {
        released = true;
        ipTracker.release(ipHash);
      }
    };

    const url = new URL(req.url ?? '/', 'http://localhost');
    const qId = url.searchParams.get('id');
    const cId = parseCookie(req.headers.cookie, 'tc_id');
    const candidateId = qId ?? cId;
    const browserId =
      candidateId && VALID_BROWSER_ID.test(candidateId) ? candidateId : crypto.randomUUID();

    const country = getClientCountry(req);
    const session = await matchmaker.registerConnection({ ws, browserId, ipHash, country });
    if (!session) {
      releaseIp();
      return;
    }

    ws.on('pong', () => {
      session.isAlive = true;
    });

    ws.on('message', (data: RawData, isBinary: boolean) => {
      if (isBinary) {
        ws.close(1003, 'Binary frames not supported');
        return;
      }
      const text = typeof data === 'string' ? data : data.toString('utf8');
      void matchmaker.handleMessage(session, text);
    });

    ws.on('close', () => {
      releaseIp();
      matchmaker.handleDisconnect(session);
    });

    ws.on('error', () => {
      releaseIp();
      matchmaker.handleDisconnect(session);
    });
  });

  const heartbeatTimer =
    heartbeatIntervalMs > 0
      ? setInterval(() => {
          matchmaker.sweepHeartbeats();
        }, heartbeatIntervalMs)
      : null;
  heartbeatTimer?.unref();

  async function start(): Promise<{ port: number; url: string }> {
    const port = config.port ?? Number(process.env.PORT ?? 3000);
    const host = config.host ?? '0.0.0.0';
    await new Promise<void>((resolve) => {
      httpServer.listen(port, host, () => resolve());
    });
    const addr = httpServer.address();
    const boundPort = typeof addr === 'object' && addr ? addr.port : port;
    return { port: boundPort, url: `http://127.0.0.1:${boundPort}` };
  }

  async function close(): Promise<void> {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    matchmaker.dispose();
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    httpServer.closeAllConnections();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    if (cluster) await cluster.close();
    await store.close();
  }

  return { httpServer, wss, matchmaker, store, start, close };
}
