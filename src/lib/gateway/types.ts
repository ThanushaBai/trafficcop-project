export type Decision = "allowed" | "rate_limited" | "waf_blocked";

export type Policy = {
  ratePerSecond: number;
  burst: number;
  wafEnabled: boolean;
};

export type RequestInput = {
  ip: string;
  method: "GET" | "POST";
  path: string;
  query: string;
};

export type StageKey = "waf" | "rate_limit" | "backend";
export type StageOutcome = "pass" | "block" | "skip";

export type Stage = {
  key: StageKey;
  outcome: StageOutcome;
  detail: string;
  durationMs: number;
};

export type BackendResponse = {
  status: number;
  body: string;
  contentType: string;
  bytes: number;
};

export type RequestResult = {
  id: number;
  ts: number;
  ip: string;
  method: string;
  path: string;
  query: string;
  target: string;
  decision: Decision;
  status: number;
  bytes: number;
  latencyMs: number;
  reason: string;
  stages: Stage[];
  backend?: BackendResponse;
  bucketAfter: { used: number; capacity: number };
  log: string;
};

export type LogEntry = {
  id: number;
  ts: number;
  time: string;
  ip: string;
  requestLine: string;
  status: number | null;
  decision: Decision | "system";
  reason: string;
  log: string;
};

export type BucketSnapshot = {
  ip: string;
  used: number;
  capacity: number;
  freeSlots: number;
  nextSlotInMs: number | null;
  lastSeen: number;
};

export type Metrics = {
  total: number;
  allowed: number;
  wafBlocked: number;
  rateLimited: number;
  backendHits: number;
  startedAt: number;
  uptimeMs: number;
};

export type ThroughputBin = {
  t: number;
  allowed: number;
  wafBlocked: number;
  rateLimited: number;
};

export type GatewayState = {
  policy: Policy;
  metrics: Metrics;
  logs: LogEntry[];
  buckets: BucketSnapshot[];
  timeline: ThroughputBin[];
  serverTime: number;
};
