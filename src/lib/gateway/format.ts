import type { Decision, RequestResult } from "./types";

export function statusText(status: number): string {
  switch (status) {
    case 200:
      return "200 OK";
    case 403:
      return "403 Forbidden";
    case 404:
      return "404 Not Found";
    case 429:
      return "429 Too Many Requests";
    default:
      return String(status);
  }
}

export function decisionLabel(decision: Decision): string {
  if (decision === "allowed") return "allowed";
  if (decision === "rate_limited") return "rate limited";
  return "WAF blocked";
}

export function decisionTag(decision: Decision | "system"): string {
  if (decision === "allowed") return "allow";
  if (decision === "rate_limited") return "limit_req";
  if (decision === "waf_blocked") return "waf_block";
  return "notice";
}

export function formatCount(n: number): string {
  return n.toLocaleString("en-US");
}

export function formatUptime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 60) return `${minutes}m ${totalSeconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function sumRun(results: RequestResult[]) {
  let allowed = 0;
  let rateLimited = 0;
  let wafBlocked = 0;
  for (const r of results) {
    if (r.decision === "allowed") allowed += 1;
    else if (r.decision === "rate_limited") rateLimited += 1;
    else wafBlocked += 1;
  }
  return { total: results.length, allowed, rateLimited, wafBlocked };
}

export function summarizeRun(results: RequestResult[]): string {
  if (results.length === 0) return "";
  if (results.length === 1) {
    const r = results[0];
    if (r.decision === "waf_blocked") {
      return "WAF terminated the request with 403 before it could be proxied.";
    }
    if (r.decision === "rate_limited") {
      return "Token bucket was full — Nginx returned 429 without proxying.";
    }
    return `Passed both gates and reached FastAPI (${statusText(r.status)}).`;
  }
  const { allowed, rateLimited, wafBlocked } = sumRun(results);
  const parts: string[] = [];
  if (wafBlocked > 0) parts.push(`${wafBlocked} rejected by the WAF with 403`);
  if (rateLimited > 0) parts.push(`${rateLimited} dropped by the rate limiter with 429`);
  if (allowed > 0) parts.push(`${allowed} admitted to trafficcop-backend-svc`);
  return `${parts.join(" · ")}.`;
}
