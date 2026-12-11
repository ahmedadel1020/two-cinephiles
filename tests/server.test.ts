import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createAppServer } from '../src/server/app.js';
import { InMemoryClusterHub } from '../src/server/cluster.js';
import type { ServerMessage } from '../src/shared/types.js';

interface TestClient {
  ws: WebSocket;
  messages: ServerMessage[];
  waitFor: (predicate: (m: ServerMessage) => boolean, timeoutMs?: number) => Promise<ServerMessage>;
  send: (payload: unknown) => void;
  close: () => Promise<void>;
}

async function connectClient(wsUrl: string, browserId: string): Promise<TestClient> {
  const ws = new WebSocket(`${wsUrl}?id=${encodeURIComponent(browserId)}`);
  const messages: ServerMessage[] = [];
  const waiters: Array<{ pred: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }> = [];

  ws.on('message', (data) => {
    const parsed = JSON.parse(data.toString('utf8')) as ServerMessage;
    messages.push(parsed);
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].pred(parsed)) {
        const w = waiters.splice(i, 1)[0];
        w.resolve(parsed);
      }
    }
  });

  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });

  const waitFor = (pred: (m: ServerMessage) => boolean, timeoutMs = 3000) => {
    const existing = messages.find(pred);
    if (existing) return Promise.resolve(existing);
    return new Promise<ServerMessage>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for WS message')), timeoutMs);
      waiters.push({
        pred,
        resolve: (m) => {
          clearTimeout(timer);
          resolve(m);
        },
      });
    });
  };

  await waitFor((m) => m.type === 'hello');

  return {
    ws,
    messages,
    waitFor,
    send: (payload) => ws.send(JSON.stringify(payload)),
    close: async () => {
      if (ws.readyState === WebSocket.CLOSED) return;
      await new Promise<void>((resolve) => {
        ws.once('close', () => resolve());
        ws.close();
      });
    },
  };
}

describe('two cinephiles WebSocket server', () => {
  let activeApp: Awaited<ReturnType<typeof createAppServer>> | null = null;

  afterEach(async () => {
    if (activeApp) {
      await activeApp.close();
      activeApp = null;
    }
  });

  it('pairs two users, relays chat, plays a game, and supports reconnect recovery', async () => {
    activeApp = await createAppServer({
      port: 0,
      maxConnsPerIp: 20,
      reconnectGraceMs: 2000,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });
    const { port, url } = await activeApp.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const c1 = await connectClient(wsUrl, 'user-aaaa-1111');
    const c2 = await connectClient(wsUrl, 'user-bbbb-2222');

    c1.send({ type: 'join', mood: 'indie', spoilerFree: true });
    await c1.waitFor((m) => m.type === 'waiting');

    c2.send({ type: 'join', mood: 'indie', spoilerFree: true });
    const m1 = await c1.waitFor((m) => m.type === 'matched');
    const m2 = await c2.waitFor((m) => m.type === 'matched');
    expect(m1.type).toBe('matched');
    expect(m2.type).toBe('matched');

    // Relay chat
    c1.send({ type: 'chat', text: 'Have you seen Past Lives?' });
    const chatOn2 = await c2.waitFor(
      (m) => m.type === 'chat' && m.line.text === 'Have you seen Past Lives?',
    );
    expect(chatOn2.type === 'chat' && chatOn2.line.sender).toBe('stranger');

    // Simulate c1 page refresh during reconnect grace period
    await c1.close();
    const c1Reconnected = await connectClient(wsUrl, 'user-aaaa-1111');
    const resumed = await c1Reconnected.waitFor((m) => m.type === 'matched' && m.resumed === true);
    expect(resumed.type).toBe('matched');
    if (resumed.type === 'matched') {
      expect(resumed.recentMessages?.some((l) => l.text === 'Have you seen Past Lives?')).toBe(true);
    }

    // Check /health and /flags/<cc>.svg endpoints
    const healthRes = await fetch(`${url}/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { status: string; activeRooms: number };
    expect(health.status).toBe('ok');
    expect(health.activeRooms).toBe(1);

    const flagRes = await fetch(`${url}/flags/eg.svg`);
    expect(flagRes.status).toBe(200);
    expect(flagRes.headers.get('content-type')).toContain('image/svg+xml');

    await c1Reconnected.close();
    await c2.close();
  });

  it('widens mood filter when user clicks Anyone is fine', async () => {
    activeApp = await createAppServer({
      port: 0,
      maxConnsPerIp: 20,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });
    const { port } = await activeApp.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const c1 = await connectClient(wsUrl, 'user-widen-1111');
    const c2 = await connectClient(wsUrl, 'user-widen-2222');

    c1.send({ type: 'join', mood: 'horror', spoilerFree: true });
    c2.send({ type: 'join', mood: 'any', spoilerFree: true });
    await c1.waitFor((m) => m.type === 'waiting');
    await c2.waitFor((m) => m.type === 'waiting');

    c1.send({ type: 'widen' });
    const matched1 = await c1.waitFor((m) => m.type === 'matched');
    const matched2 = await c2.waitFor((m) => m.type === 'matched');
    expect(matched1.type).toBe('matched');
    expect(matched2.type).toBe('matched');

    await c1.close();
    await c2.close();
  });

  it('enforces per-IP connection limits cleanly without crashing', async () => {
    activeApp = await createAppServer({
      port: 0,
      maxConnsPerIp: 2,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });
    const { port } = await activeApp.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const c1 = await connectClient(wsUrl, 'user-cap-1111');
    const c2 = await connectClient(wsUrl, 'user-cap-2222');

    await expect(connectClient(wsUrl, 'user-cap-3333')).rejects.toThrow();

    await c1.close();
    await c2.close();
  });

  it('bans an offender after reaching the report threshold', async () => {
    activeApp = await createAppServer({
      port: 0,
      maxConnsPerIp: 20,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });
    const { port } = await activeApp.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const offenderId = 'offender-9999';
    for (let i = 1; i <= 4; i++) {
      const offender = await connectClient(wsUrl, offenderId);
      const reporter = await connectClient(wsUrl, `reporter-000${i}`);

      offender.send({ type: 'join', mood: 'any', spoilerFree: true });
      reporter.send({ type: 'join', mood: 'any', spoilerFree: true });

      await reporter.waitFor((m) => m.type === 'matched');
      reporter.send({ type: 'report' });

      if (i === 4) {
        const bannedMsg = await offender.waitFor((m) => m.type === 'banned');
        expect(bannedMsg.type).toBe('banned');
      }

      await reporter.close();
      await offender.close();
    }

    // Offender cannot reconnect after ban
    const blockedWs = new WebSocket(`${wsUrl}?id=${offenderId}`);
    const firstMsg = await new Promise<ServerMessage>((resolve) => {
      blockedWs.on('message', (d) => resolve(JSON.parse(d.toString('utf8')) as ServerMessage));
    });
    expect(firstMsg.type).toBe('banned');
    blockedWs.close();
  });

  it('pairs, chats, plays games, and resumes across two separate server instances via ClusterAdapter', async () => {
    const hub = new InMemoryClusterHub();
    const appA = createAppServer({
      port: 0,
      cluster: hub.createAdapter(),
      maxConnsPerIp: 20,
      reconnectGraceMs: 2000,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });
    const appB = createAppServer({
      port: 0,
      cluster: hub.createAdapter(),
      maxConnsPerIp: 20,
      reconnectGraceMs: 2000,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });

    try {
      const aInfo = await appA.start();
      const bInfo = await appB.start();

      const c1 = await connectClient(`ws://127.0.0.1:${aInfo.port}/ws`, 'cluster-user-1111');
      const c2 = await connectClient(`ws://127.0.0.1:${bInfo.port}/ws`, 'cluster-user-2222');

      c1.send({ type: 'join', mood: 'classics', spoilerFree: true });
      await c1.waitFor((m) => m.type === 'waiting');

      c2.send({ type: 'join', mood: 'classics', spoilerFree: true });
      const m1 = await c1.waitFor((m) => m.type === 'matched');
      const m2 = await c2.waitFor((m) => m.type === 'matched');
      expect(m1.type).toBe('matched');
      expect(m2.type).toBe('matched');

      // Cross-instance chat
      c1.send({ type: 'chat', text: 'Vertigo or Rear Window?' });
      const chatOn2 = await c2.waitFor(
        (m) => m.type === 'chat' && m.line.text === 'Vertigo or Rear Window?',
      );
      expect(chatOn2.type === 'chat' && chatOn2.line.sender).toBe('stranger');

      // Cross-instance game (c2 is on appB, host is appA)
      c2.send({ type: 'game_start', kind: 'hottake' });
      await c1.waitFor((m) => m.type === 'game_state' && m.game.kind === 'hottake');
      await c2.waitFor((m) => m.type === 'game_state' && m.game.kind === 'hottake');

      c2.send({ type: 'game_action', action: { type: 'hottake_vote', stance: 'agree' } });
      c1.send({ type: 'game_action', action: { type: 'hottake_vote', stance: 'disagree' } });
      const revealed = await c2.waitFor(
        (m) => m.type === 'game_state' && m.game.kind === 'hottake' && m.game.revealed,
      );
      expect(revealed.type).toBe('game_state');

      // Reconnect c1 onto appB (different instance!) and verify history + game recovery
      await c1.close();
      const c1Moved = await connectClient(`ws://127.0.0.1:${bInfo.port}/ws`, 'cluster-user-1111');
      const resumed = await c1Moved.waitFor((m) => m.type === 'matched' && m.resumed === true);
      expect(resumed.type).toBe('matched');
      if (resumed.type === 'matched') {
        expect(resumed.recentMessages?.some((l) => l.text === 'Vertigo or Rear Window?')).toBe(true);
        expect(resumed.activeGame?.kind).toBe('hottake');
      }

      // Skip after moving instances
      c2.send({ type: 'skip' });
      const left = await c1Moved.waitFor((m) => m.type === 'partner_left');
      expect(left.type === 'partner_left' && left.reason).toBe('skipped');

      await c1Moved.close();
      await c2.close();
    } finally {
      await appA.close();
      await appB.close();
    }
  });

  it('uses x-forwarded-for when RENDER=true so reverse-proxied users do not hit shared IP cap', async () => {
    const prevRender = process.env.RENDER;
    process.env.RENDER = 'true';
    try {
      activeApp = createAppServer({
        port: 0,
        maxConnsPerIp: 1,
        onlineBroadcastIntervalMs: 0,
        heartbeatIntervalMs: 0,
      });
      const { port } = await activeApp.start();
      const wsUrl = `ws://127.0.0.1:${port}/ws`;

      const connectWithIp = async (id: string, ip: string) => {
        const ws = new WebSocket(`${wsUrl}?id=${id}`, {
          headers: { 'x-forwarded-for': ip },
        });
        await new Promise<void>((resolve, reject) => {
          ws.once('open', () => resolve());
          ws.once('error', reject);
        });
        return ws;
      };

      const w1 = await connectWithIp('proxy-u1-1111', '203.0.113.10');
      const w2 = await connectWithIp('proxy-u2-2222', '203.0.113.11');
      expect(w1.readyState).toBe(WebSocket.OPEN);
      expect(w2.readyState).toBe(WebSocket.OPEN);

      w1.close();
      w2.close();
    } finally {
      if (prevRender === undefined) delete process.env.RENDER;
      else process.env.RENDER = prevRender;
    }
  });

  it('supports replying to messages and toggling emoji reactions', async () => {
    activeApp = createAppServer({
      port: 0,
      maxConnsPerIp: 20,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });
    const { port } = await activeApp.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const c1 = await connectClient(wsUrl, 'react-user-1111');
    const c2 = await connectClient(wsUrl, 'react-user-2222');

    c1.send({ type: 'join', mood: 'any', spoilerFree: true });
    c2.send({ type: 'join', mood: 'any', spoilerFree: true });
    await c1.waitFor((m) => m.type === 'matched');
    await c2.waitFor((m) => m.type === 'matched');

    c1.send({ type: 'chat', text: 'Citizen Kane or Casablanca?' });
    const msgOn2 = await c2.waitFor(
      (m) => m.type === 'chat' && m.line.text === 'Citizen Kane or Casablanca?',
    );
    if (msgOn2.type !== 'chat') throw new Error('expected chat');
    const firstId = msgOn2.line.id;

    // Reply from c2
    c2.send({ type: 'chat', text: 'Casablanca every time', replyToId: firstId });
    const replyOn1 = await c1.waitFor(
      (m) => m.type === 'chat' && m.line.text === 'Casablanca every time',
    );
    expect(replyOn1.type).toBe('chat');
    if (replyOn1.type === 'chat') {
      expect(replyOn1.line.replyTo?.id).toBe(firstId);
      expect(replyOn1.line.replyTo?.sender).toBe('you');
    }

    // React from c2, then also from c1, then toggle off from c2
    c2.send({ type: 'react', messageId: firstId, emoji: '🔥' });
    const r1 = await c1.waitFor((m) => m.type === 'reaction' && m.messageId === firstId);
    expect(r1.type).toBe('reaction');
    if (r1.type === 'reaction') {
      expect(r1.reactions).toEqual([{ emoji: '🔥', count: 1, mine: false }]);
    }

    c1.send({ type: 'react', messageId: firstId, emoji: '🔥' });
    const r2 = await c2.waitFor(
      (m) => m.type === 'reaction' && m.messageId === firstId && m.reactions[0]?.count === 2,
    );
    expect(r2.type).toBe('reaction');

    c2.send({ type: 'react', messageId: firstId, emoji: '🔥' });
    const r3 = await c2.waitFor(
      (m) =>
        m.type === 'reaction' &&
        m.messageId === firstId &&
        m.reactions[0]?.count === 1 &&
        m.reactions[0]?.mine === false,
    );
    if (r3.type === 'reaction') {
      expect(r3.reactions).toEqual([{ emoji: '🔥', count: 1, mine: false }]);
    }

    await c1.close();
    await c2.close();
  });

  it('tracks competitive scores across Rock Paper Scissors and Guess the Film and preserves on reconnect', async () => {
    activeApp = createAppServer({
      port: 0,
      maxConnsPerIp: 20,
      reconnectGraceMs: 2000,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });
    const { port } = await activeApp.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const c1 = await connectClient(wsUrl, 'score-user-1111');
    const c2 = await connectClient(wsUrl, 'score-user-2222');

    c1.send({ type: 'join', mood: 'any', spoilerFree: true });
    c2.send({ type: 'join', mood: 'any', spoilerFree: true });
    await c1.waitFor((m) => m.type === 'matched');
    await c2.waitFor((m) => m.type === 'matched');

    // Play RPS: c1 picks rock, c2 picks scissors -> c1 wins 1-0
    c1.send({ type: 'game_start', kind: 'rps' });
    await c1.waitFor((m) => m.type === 'game_state' && m.game.kind === 'rps');
    await c2.waitFor((m) => m.type === 'game_state' && m.game.kind === 'rps');

    c1.send({ type: 'game_action', action: { type: 'rps_pick', choice: 'rock' } });
    c2.send({ type: 'game_action', action: { type: 'rps_pick', choice: 'scissors' } });

    const rpsDone1 = await c1.waitFor(
      (m) => m.type === 'game_state' && m.game.kind === 'rps' && m.game.revealed,
    );
    const rpsDone2 = await c2.waitFor(
      (m) => m.type === 'game_state' && m.game.kind === 'rps' && m.game.revealed,
    );
    if (rpsDone1.type === 'game_state' && rpsDone2.type === 'game_state') {
      expect(rpsDone1.scores).toEqual({ you: 1, stranger: 0 });
      expect(rpsDone2.scores).toEqual({ you: 0, stranger: 1 });
    }

    // Play Guess the Film: reveal answer gives 0 points -> score stays 1-0
    c2.send({ type: 'game_start', kind: 'guess' });
    await c2.waitFor((m) => m.type === 'game_state' && m.game.kind === 'guess');
    c2.send({ type: 'game_action', action: { type: 'guess_reveal' } });
    const guessRevealed = await c2.waitFor(
      (m) => m.type === 'game_state' && m.game.kind === 'guess' && m.game.answer !== null,
    );
    if (guessRevealed.type === 'game_state') {
      expect(guessRevealed.scores).toEqual({ you: 0, stranger: 1 });
    }

    // Reconnect c1 preserves 1-0 score
    await c1.close();
    const c1Back = await connectClient(wsUrl, 'score-user-1111');
    const resumed = await c1Back.waitFor((m) => m.type === 'matched' && m.resumed === true);
    if (resumed.type === 'matched') {
      expect(resumed.scores).toEqual({ you: 1, stranger: 0 });
    }

    await c1Back.close();
    await c2.close();
  });

  it('never sends duplicate partner_left when skip and join arrive back-to-back', async () => {
    activeApp = createAppServer({
      port: 0,
      maxConnsPerIp: 20,
      onlineBroadcastIntervalMs: 0,
      heartbeatIntervalMs: 0,
    });
    const { port } = await activeApp.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const c1 = await connectClient(wsUrl, 'dup-skip-1111');
    const c2 = await connectClient(wsUrl, 'dup-skip-2222');

    c1.send({ type: 'join', mood: 'any', spoilerFree: true });
    c2.send({ type: 'join', mood: 'any', spoilerFree: true });
    await c1.waitFor((m) => m.type === 'matched');
    await c2.waitFor((m) => m.type === 'matched');

    c1.send({ type: 'skip' });
    c1.send({ type: 'join', mood: 'any', spoilerFree: true });

    await c2.waitFor((m) => m.type === 'partner_left');
    await c1.waitFor((m) => m.type === 'waiting');
    await new Promise((r) => setTimeout(r, 50));

    const leftCount = c2.messages.filter((m) => m.type === 'partner_left').length;
    expect(leftCount).toBe(1);
    expect(c1.messages.some((m) => m.type === 'error')).toBe(false);

    await c1.close();
    await c2.close();
  });
});
