import { POLICY_LIMITS } from "./config";
import type { Policy, RequestInput } from "./types";

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const PATH = /^\/[A-Za-z0-9._~\-/]*$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const METHODS = new Set(["GET", "POST"]);

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseInt(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (!Number.isInteger(rounded) || rounded < min || rounded > max) return null;
  return rounded;
}

export function parseRequestInput(raw: unknown, index: number): ParseResult<RequestInput> {
  if (!isRecord(raw)) return { ok: false, error: `requests[${index}] must be an object` };

  const ip = typeof raw.ip === "string" ? raw.ip.trim() : "";
  if (!IPV4.test(ip)) {
    return { ok: false, error: `requests[${index}].ip must be a valid IPv4 address` };
  }

  const method = typeof raw.method === "string" ? raw.method.toUpperCase() : "GET";
  if (!METHODS.has(method)) {
    return { ok: false, error: `requests[${index}].method must be GET or POST` };
  }

  let path = typeof raw.path === "string" ? raw.path.trim() : "/";
  if (path === "") path = "/";
  if (path.length > 200 || !PATH.test(path)) {
    return {
      ok: false,
      error: `requests[${index}].path must start with / and use URL path characters`,
    };
  }

  let query = typeof raw.query === "string" ? raw.query : "";
  if (query.startsWith("?")) query = query.slice(1);
  if (query.length > 512) {
    return { ok: false, error: `requests[${index}].query must be 512 characters or fewer` };
  }
  if (CONTROL_CHARS.test(query)) {
    return { ok: false, error: `requests[${index}].query contains control characters` };
  }

  return {
    ok: true,
    value: { ip, method: method as RequestInput["method"], path, query },
  };
}

export function parseRequestBatch(body: unknown): ParseResult<RequestInput[]> {
  if (!isRecord(body) || !Array.isArray(body.requests)) {
    return { ok: false, error: "Body must include a requests array" };
  }
  if (body.requests.length < 1 || body.requests.length > POLICY_LIMITS.maxRequestsPerCall) {
    return {
      ok: false,
      error: `Send between 1 and ${POLICY_LIMITS.maxRequestsPerCall} requests per call`,
    };
  }

  const requests: RequestInput[] = [];
  for (let i = 0; i < body.requests.length; i++) {
    const parsed = parseRequestInput(body.requests[i], i);
    if (!parsed.ok) return parsed;
    requests.push(parsed.value);
  }
  return { ok: true, value: requests };
}

export function parsePolicy(body: unknown): ParseResult<Policy> {
  if (!isRecord(body)) return { ok: false, error: "Body must be a JSON object" };

  const ratePerSecond = parseInt(
    body.ratePerSecond,
    POLICY_LIMITS.rateMin,
    POLICY_LIMITS.rateMax,
  );
  if (ratePerSecond === null) {
    return {
      ok: false,
      error: `ratePerSecond must be an integer between ${POLICY_LIMITS.rateMin} and ${POLICY_LIMITS.rateMax}`,
    };
  }

  const burst = parseInt(body.burst, POLICY_LIMITS.burstMin, POLICY_LIMITS.burstMax);
  if (burst === null) {
    return {
      ok: false,
      error: `burst must be an integer between ${POLICY_LIMITS.burstMin} and ${POLICY_LIMITS.burstMax}`,
    };
  }

  if (typeof body.wafEnabled !== "boolean") {
    return { ok: false, error: "wafEnabled must be a boolean" };
  }

  return { ok: true, value: { ratePerSecond, burst, wafEnabled: body.wafEnabled } };
}
