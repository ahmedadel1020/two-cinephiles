# Architecture & Scaling to 5,000+ Concurrent Users

**two cinephiles** is designed around the same ultra-low-overhead principles as `twostrangers.xyz`, tailored for film discussions and engineered so a single small server instance can hold **5,000+ concurrent WebSocket connections** without crashing or spiking memory.

## Why Standard WebSocket Apps Crash at 5,000 Users (and How We Prevent It)

1. **`perMessageDeflate: false` (Saves ~1.25 GB RAM)**
   Enabling per-message zlib compression allocates ~250 KB of native C++ deflate/inflate buffers per socket. Across 5,000 users that burns ~1.25 GB of native memory outside V8's heap. Disabling it keeps 5,000 idle/chatting sockets in ~150–300 MB RSS total.
2. **O(1) Matchmaking Queues (`Map<queueKey, Set<browserId>>`)**
   Searching, adding, and deleting on disconnect/skip are all O(1) operations—never scanning arrays of thousands of waiting users.
3. **Throttled Online-Count Broadcasts**
   Broadcasting the online count on every join/leave creates $O(N^2)$ traffic during traffic bursts (5,000 joins = 25M frames). Instead, `online` updates flush on a 3-second tick only when the count changed, skipping slow clients.
4. **Backpressure & Slow-Consumer Eviction**
   Every outbound send checks `ws.bufferedAmount > 64 KB` and terminates stalled TCP sockets so slow mobile clients cannot exhaust server memory.
5. **Heartbeat Zombie Sweep**
   A 25-second `ping`/`pong` sweep terminates half-open connections cleanly.
6. **Per-IP Connection Caps, Frame Limits & Token-Bucket Rate Limiting**
   - `maxPayload: 4096` (4 KB max frame) blocks memory-bomb payloads.
   - `IpConnectionTracker` caps concurrent sockets per IP (`MAX_CONNS_PER_IP=6`).
   - `TokenBucketLimiter` throttles message floods, skip-spamming, and game-action spam per browser ID.
7. **Graceful Reconnection Without Database Writes**
   Messages are never persisted to disk. Only the last 30 lines and active game state live in room memory during a short 15s reconnect grace window, then vanish when the chat ends.

---

## Production Deployment Blueprint (5,000+ Users)

```text
Users (5,000+ wss://)
   │
   ▼
Cloudflare (DNS + DDoS + WAF + CF-IPCountry header + Turnstile if abused)
   │
   ▼
Fly.io / Railway / Hetzner VPS (2 vCPU, 1–2 GB RAM, Node 24 / uWebSockets.js)
   ├── Serves static frontend (/, /styles.css, /app.js) from RAM cache
   ├── Handles /ws matchmaking, chat relay, and 2-player film games
   └── Connects to Redis (REDIS_URL) for 30-day ban lists & report deduplication
```

### Recommended Production Environment Variables
- `PORT=3000`
- `TRUST_PROXY=1` (when behind Cloudflare / Nginx / Fly proxy so `cf-connecting-ip` and `cf-ipcountry` are respected)
- `IP_HASH_SECRET=<long-random-secret>` (HMAC salt so raw IPs are never stored)
- `REDIS_URL=redis://...` (persists 30-day bans and report sets across restarts)
- `MAX_CONNS_PER_IP=6`
- `MAX_GLOBAL_CONNECTIONS=10000`
- Linux host `ulimit -n 65535` (raise open file descriptors above the default 1024 before running 5,000+ sockets).
