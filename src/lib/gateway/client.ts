import type { GatewayState, Policy, RequestInput, RequestResult } from "./types";

export const STATE_KEY = "/api/gateway/state";

export async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Request failed with ${res.status}`);
  return res.json() as Promise<T>;
}

export async function postJson<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Request failed with ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export type StateResponse = { state: GatewayState };
export type SimulateResponse = { results: RequestResult[]; state: GatewayState };

export function simulateGateways(requests: RequestInput[]): Promise<SimulateResponse> {
  return postJson<SimulateResponse>("/api/gateway/simulate", { requests });
}

export function applyPolicy(policy: Policy): Promise<StateResponse> {
  return postJson<StateResponse>("/api/gateway/policy", policy);
}

export function resetGateway(): Promise<StateResponse> {
  return postJson<StateResponse>("/api/gateway/reset");
}
