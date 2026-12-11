import crypto from 'node:crypto';
import WebSocket from 'ws';
import { createAppServer } from '../src/server/app.js';

const TARGET_CONNECTIONS = Number(process.env.LOAD_CONNS ?? 1000);
const BATCH_SIZE = 100;

async function main() {
  const app = await createAppServer({
    port: 0,
    maxConnsPerIp: TARGET_CONNECTIONS + 50,
    maxGlobalConns: TARGET_CONNECTIONS + 500,
    onlineBroadcastIntervalMs: 3000,
    heartbeatIntervalMs: 0,
  });

  const { port, url } = await app.start();
  const wsUrl = `ws://127.0.0.1:${port}/ws`;
  const sockets: WebSocket[] = [];
  let matchedCount = 0;

  const t0 = Date.now();
  for (let i = 0; i < TARGET_CONNECTIONS; i += BATCH_SIZE) {
    const batch: Promise<void>[] = [];
    for (let j = 0; j < BATCH_SIZE && i + j < TARGET_CONNECTIONS; j++) {
      const id = crypto.randomUUID();
      batch.push(
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`${wsUrl}?id=${id}`);
          ws.once('open', () => {
            ws.send(JSON.stringify({ type: 'join', mood: 'any', spoilerFree: true }));
            resolve();
          });
          ws.on('message', (data) => {
            const msg = JSON.parse(data.toString('utf8')) as { type: string };
            if (msg.type === 'matched') matchedCount += 1;
          });
          ws.once('error', reject);
          sockets.push(ws);
        }),
      );
    }
    await Promise.all(batch);
  }

  // Allow matchmaker frames to settle
  await new Promise((r) => setTimeout(r, 400));

  const healthRes = await fetch(`${url}/health`);
  const health = await healthRes.json();
  const elapsedMs = Date.now() - t0;

  console.log(
    JSON.stringify(
      {
        targetConnections: TARGET_CONNECTIONS,
        elapsedMs,
        matchedEventsReceived: matchedCount,
        serverHealth: health,
      },
      null,
      2,
    ),
  );

  for (const ws of sockets) {
    ws.terminate();
  }
  await app.close();
}

await main();
