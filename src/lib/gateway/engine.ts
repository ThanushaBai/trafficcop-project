import {
  POLICY_LIMITS,
  WAF_PATTERN_LABELS,
  WAF_REGEX,
} from "./config";
import type {
  BackendResponse,
  BucketSnapshot,
  Decision,
  GatewayState,
  LogEntry,
  Metrics,
  Policy,
  RequestInput,
  RequestResult,
  Stage,
  ThroughputBin,
} from "./types";

type Bucket = { excess: number; last: number; lastSeen: number };

type Bin = { allowed: number; wafBlocked: number; rateLimited: number };

type Engine = {
  policy: Policy;
  metrics: Omit<Metrics, "uptimeMs">;
  buckets: Map<string, Bucket>;
  logs: LogEntry[];
  bins: Map<number, Bin>;
  nextId: number;
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const TIMELINE_SECONDS = 60;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** Combined-log timestamp, e.g. 25/Dec/2026:14:02:11 +0000 */
function formatNginxTime(ts: number): string {
  const d = new Date(ts);
  return `${pad2(d.getUTCDate())}/${MONTHS[d.getUTCMonth()]}/${d.getUTCFullYear()}:${pad2(
    d.getUTCHours(),
  )}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())} +0000`;
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`;
}

function round(n: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

/** The FastAPI app shipped in api.py, invoked in-process. */
function invokeBackend(method: string, path: string): BackendResponse {
  if (method === "GET" && path === "/") {
    const body = JSON.stringify({ message: "Hello from the secure backend!" });
    return { status: 200, body, contentType: "application/json", bytes: body.length };
  }
  if (method === "GET" && path === "/health") {
    const body = JSON.stringify({ status: "healthy" });
    return { status: 200, body, contentType: "application/json", bytes: body.length };
  }
  const body = JSON.stringify({ detail: "Not Found" });
  return { status: 404, body, contentType: "application/json", bytes: body.length };
}

function createEngine(): Engine {
  return {
    policy: { ratePerSecond: 3, burst: 5, wafEnabled: true },
    metrics: {
      total: 0,
      allowed: 0,
      wafBlocked: 0,
      rateLimited: 0,
      backendHits: 0,
      startedAt: Date.now(),
    },
    buckets: new Map(),
    logs: [],
    bins: new Map(),
    nextId: 1,
  };
}

const store = globalThis as unknown as { __trafficcopEngine?: Engine };

export function getEngine(): Engine {
  if (!store.__trafficcopEngine) {
    store.__trafficcopEngine = createEngine();
  }
  return store.__trafficcopEngine;
}

function pushLog(engine: Engine, entry: Omit<LogEntry, "id">): void {
  engine.logs.unshift({ ...entry, id: engine.nextId++ });
  if (engine.logs.length > POLICY_LIMITS.maxLogEntries) {
    engine.logs.length = POLICY_LIMITS.maxLogEntries;
  }
}

function pushSystemLog(engine: Engine, message: string): void {
  const ts = Date.now();
  pushLog(engine, {
    ts,
    time: formatClock(ts),
    ip: "control-plane",
    requestLine: message,
    status: null,
    decision: "system",
    reason: message,
    log: `${formatNginxTime(ts)} [notice] control-plane: ${message}`,
  });
}

function recordBin(engine: Engine, ts: number, decision: Decision): void {
  const sec = Math.floor(ts / 1000);
  let bin = engine.bins.get(sec);
  if (!bin) {
    bin = { allowed: 0, wafBlocked: 0, rateLimited: 0 };
    engine.bins.set(sec, bin);
  }
  if (decision === "allowed") bin.allowed += 1;
  else if (decision === "rate_limited") bin.rateLimited += 1;
  else bin.wafBlocked += 1;

  const cutoff = sec - TIMELINE_SECONDS - 2;
  for (const key of engine.bins.keys()) {
    if (key < cutoff) engine.bins.delete(key);
  }
}

function pruneBuckets(engine: Engine, now: number): void {
  if (engine.buckets.size <= 512) return;
  const rate = engine.policy.ratePerSecond;
  for (const [ip, bucket] of engine.buckets) {
    const used = Math.max(0, bucket.excess - ((now - bucket.last) / 1000) * rate);
    if (used <= 0.001 && now - bucket.lastSeen > 60_000) {
      engine.buckets.delete(ip);
    }
  }
}

/**
 * Runs one request through the gateway pipeline in the same order Nginx does:
 * rewrite-phase WAF check first, then limit_req in the preaccess phase, then
 * the upstream proxy pass. The leaky bucket mirrors ngx_http_limit_req_module:
 * `burst + 1` requests may arrive back-to-back, and excess drains at `rate`.
 */
export function processRequest(engine: Engine, input: RequestInput): RequestResult {
  const { policy } = engine;
  const startedPerf = performance.now();
  const ts = Date.now();
  const target = input.query ? `${input.path}?${input.query}` : input.path;
  const stages: Stage[] = [];

  const wafT0 = performance.now();
  const wafMatch = policy.wafEnabled ? (WAF_REGEX.exec(input.query)?.[0] ?? null) : null;
  const wafMs = performance.now() - wafT0;

  if (policy.wafEnabled && wafMatch) {
    const label = WAF_PATTERN_LABELS[wafMatch] ?? `pattern "${wafMatch}"`;
    stages.push({
      key: "waf",
      outcome: "block",
      detail: `Regex matched ${label} in $args`,
      durationMs: round(wafMs, 3),
    });
    stages.push({
      key: "rate_limit",
      outcome: "skip",
      detail: "Not evaluated — request terminated in the rewrite phase",
      durationMs: 0,
    });
    stages.push({
      key: "backend",
      outcome: "skip",
      detail: "Never proxied to trafficcop-backend-svc",
      durationMs: 0,
    });

    const result: RequestResult = {
      id: engine.nextId++,
      ts,
      ip: input.ip,
      method: input.method,
      path: input.path,
      query: input.query,
      target,
      decision: "waf_blocked",
      status: 403,
      bytes: 555,
      latencyMs: round(performance.now() - startedPerf, 3),
      reason: `WAF blocked the query string: ${label} in $args`,
      stages,
      bucketAfter: snapshotBucket(engine, input.ip),
      log: "",
    };
    result.log = buildLog(engine, result, `waf_blocked pattern="${wafMatch}"`);
    commit(engine, result, ts);
    return result;
  }

  stages.push({
    key: "waf",
    outcome: policy.wafEnabled ? "pass" : "skip",
    detail: policy.wafEnabled
      ? "No WAF pattern matched $args"
      : "WAF rule disabled from the control plane",
    durationMs: round(wafMs, 3),
  });

  const limitT0 = performance.now();
  const capacity = policy.burst + 1;
  let bucket = engine.buckets.get(input.ip);
  if (!bucket) {
    bucket = { excess: 0, last: ts, lastSeen: ts };
    engine.buckets.set(input.ip, bucket);
    pruneBuckets(engine, ts);
  }
  const elapsedSec = Math.max(0, ts - bucket.last) / 1000;
  const drained = Math.max(0, bucket.excess - elapsedSec * policy.ratePerSecond);
  const attempted = drained + 1;
  const admitted = attempted <= capacity + 1e-9;
  bucket.excess = admitted ? attempted : drained;
  bucket.last = ts;
  bucket.lastSeen = ts;
  const limitMs = performance.now() - limitT0;

  if (!admitted) {
    stages.push({
      key: "rate_limit",
      outcome: "block",
      detail: `Bucket full — ${round(drained, 2)}/${capacity} slots in use`,
      durationMs: round(limitMs, 3),
    });
    stages.push({
      key: "backend",
      outcome: "skip",
      detail: "Never proxied — request rejected with 429",
      durationMs: 0,
    });

    const result: RequestResult = {
      id: engine.nextId++,
      ts,
      ip: input.ip,
      method: input.method,
      path: input.path,
      query: input.query,
      target,
      decision: "rate_limited",
      status: 429,
      bytes: 189,
      latencyMs: round(performance.now() - startedPerf, 3),
      reason: `Rate limit exceeded — zone=mylimit allows ${policy.ratePerSecond} r/s with burst=${policy.burst}`,
      stages,
      bucketAfter: { used: round(drained, 2), capacity },
      log: "",
    };
    result.log = buildLog(
      engine,
      result,
      `limit_req=zone:mylimit rate=${policy.ratePerSecond}r/s burst=${policy.burst}`,
    );
    commit(engine, result, ts);
    return result;
  }

  stages.push({
    key: "rate_limit",
    outcome: "pass",
    detail: `Admitted — ${round(attempted, 2)}/${capacity} slots in use`,
    durationMs: round(limitMs, 3),
  });

  const backendT0 = performance.now();
  const backend = invokeBackend(input.method, input.path);
  const upstreamMs =
    Math.max(0.05, performance.now() - backendT0) + 0.8 + ((backend.bytes * 7) % 13) / 10;
  stages.push({
    key: "backend",
    outcome: "pass",
    detail: `FastAPI answered ${backend.status} ${backend.contentType} · ${backend.bytes} bytes`,
    durationMs: round(upstreamMs, 2),
  });

  const result: RequestResult = {
    id: engine.nextId++,
    ts,
    ip: input.ip,
    method: input.method,
    path: input.path,
    query: input.query,
    target,
    decision: "allowed",
    status: backend.status,
    bytes: backend.bytes,
    latencyMs: round(performance.now() - startedPerf + upstreamMs, 2),
    reason:
      backend.status === 200
        ? "Proxied to trafficcop-backend-svc and returned by FastAPI"
        : `Proxied to trafficcop-backend-svc — FastAPI returned ${backend.status}`,
    stages,
    backend,
    bucketAfter: { used: round(attempted, 2), capacity },
    log: "",
  };
  result.log = buildLog(
    engine,
    result,
    `upstream=trafficcop-backend-svc rt=${upstreamMs.toFixed(2)}ms`,
  );
  commit(engine, result, ts);
  return result;
}

function snapshotBucket(engine: Engine, ip: string): { used: number; capacity: number } {
  const capacity = engine.policy.burst + 1;
  const bucket = engine.buckets.get(ip);
  if (!bucket) return { used: 0, capacity };
  const now = Date.now();
  const used = Math.max(
    0,
    bucket.excess - ((now - bucket.last) / 1000) * engine.policy.ratePerSecond,
  );
  return { used: round(used, 2), capacity };
}

function buildLog(engine: Engine, result: RequestResult, extra: string): string {
  return `${result.ip} - - [${formatNginxTime(result.ts)}] "${result.method} ${result.target} HTTP/1.1" ${result.status} ${result.bytes} "-" "trafficoop-console/1.0" "${extra}"`;
}

function commit(engine: Engine, result: RequestResult, ts: number): void {
  engine.metrics.total += 1;
  if (result.decision === "allowed") {
    engine.metrics.allowed += 1;
    engine.metrics.backendHits += 1;
  } else if (result.decision === "rate_limited") {
    engine.metrics.rateLimited += 1;
  } else {
    engine.metrics.wafBlocked += 1;
  }

  recordBin(engine, ts, result.decision);
  pushLog(engine, {
    ts,
    time: formatClock(ts),
    ip: result.ip,
    requestLine: `${result.method} ${result.target} HTTP/1.1`,
    status: result.status,
    decision: result.decision,
    reason: result.reason,
    log: result.log,
  });
}

export function getState(engine: Engine): GatewayState {
  const now = Date.now();
  const rate = engine.policy.ratePerSecond;
  const capacity = engine.policy.burst + 1;

  const buckets: BucketSnapshot[] = [];
  for (const [ip, bucket] of engine.buckets) {
    const elapsedSec = Math.max(0, now - bucket.last) / 1000;
    const used = Math.max(0, bucket.excess - elapsedSec * rate);
    if (used <= 0.005 && now - bucket.lastSeen > 20_000) continue;
    const freeSlots = Math.max(0, Math.floor(capacity - used + 1e-9));
    const nextSlotInMs =
      freeSlots > 0
        ? null
        : Math.max(0, Math.ceil(((used - (capacity - 1)) / rate) * 1000));
    buckets.push({
      ip,
      used: round(used, 2),
      capacity,
      freeSlots,
      nextSlotInMs,
      lastSeen: bucket.lastSeen,
    });
  }
  buckets.sort((a, b) => b.lastSeen - a.lastSeen);

  const nowSec = Math.floor(now / 1000);
  const timeline: ThroughputBin[] = [];
  for (let sec = nowSec - (TIMELINE_SECONDS - 1); sec <= nowSec; sec++) {
    const bin = engine.bins.get(sec);
    timeline.push({
      t: sec,
      allowed: bin?.allowed ?? 0,
      wafBlocked: bin?.wafBlocked ?? 0,
      rateLimited: bin?.rateLimited ?? 0,
    });
  }

  return {
    policy: { ...engine.policy },
    metrics: { ...engine.metrics, uptimeMs: Math.max(0, now - engine.metrics.startedAt) },
    logs: engine.logs,
    buckets: buckets.slice(0, 8),
    timeline,
    serverTime: now,
  };
}

export function updatePolicy(engine: Engine, next: Policy): GatewayState {
  engine.policy = { ...next };
  engine.buckets.clear();
  pushSystemLog(
    engine,
    `policy reloaded · rate=${next.ratePerSecond}r/s burst=${next.burst} waf=${
      next.wafEnabled ? "on" : "off"
    } · zone mylimit flushed`,
  );
  return getState(engine);
}

export function resetEngine(engine: Engine): GatewayState {
  const now = Date.now();
  engine.metrics = {
    total: 0,
    allowed: 0,
    wafBlocked: 0,
    rateLimited: 0,
    backendHits: 0,
    startedAt: now,
  };
  engine.buckets.clear();
  engine.bins.clear();
  engine.logs = [];
  pushSystemLog(engine, "zone flushed · counters and log reset");
  return getState(engine);
}
