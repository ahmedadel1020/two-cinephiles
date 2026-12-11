import { createAppServer } from './app.js';

const app = await createAppServer();
const { port } = await app.start();

console.log(`two cinephiles listening on http://localhost:${port}`);

const shutdown = async (signal: string) => {
  console.log(`\nReceived ${signal}, shutting down gracefully...`);
  await app.close();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
