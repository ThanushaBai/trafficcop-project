"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { MousePointerClick } from "lucide-react";
import {
  STATE_KEY,
  applyPolicy,
  fetcher,
  resetGateway,
  simulateGateways,
  type StateResponse,
} from "@/lib/gateway/client";
import { DEFAULT_POLICY } from "@/lib/gateway/config";
import { sumRun, summarizeRun } from "@/lib/gateway/format";
import type { Policy, RequestInput, RequestResult } from "@/lib/gateway/types";
import { cn } from "@/lib/utils";
import { PipelineBoard, type Packet, type Pulse } from "./pipeline";
import { MetricTiles, ThroughputStrip } from "./metric-tiles";
import { RequestComposer } from "./request-composer";
import { Drills, type DrillKind } from "./drills";
import { PolicyPanel } from "./policy-panel";
import { ZonePanel } from "./zone-panel";
import { LogPanel } from "./log-panel";
import { TONE_BADGE, TONE_DOT, type Tone } from "./tones";

type LastRun = { label: string; results: RequestResult[] };

const FLOOD_SIZE = 20;
const LANE_COUNT = 4;

function randomIp(prefix: string): string {
  return `${prefix}.${10 + Math.floor(Math.random() * 230)}`;
}

function CountChip({ tone, count, label }: { tone: Tone; count: number; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
        TONE_BADGE[tone],
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", TONE_DOT[tone])} />
      {count} {label}
    </span>
  );
}

export function GatewayConsole() {
  const { data, mutate } = useSWR<StateResponse>(STATE_KEY, fetcher, {
    refreshInterval: 1000,
    keepPreviousData: true,
    revalidateOnFocus: true,
  });
  const state = data?.state;
  const policy: Policy = state?.policy ?? DEFAULT_POLICY;

  const [packets, setPackets] = useState<Packet[]>([]);
  const [pulse, setPulse] = useState<Pulse>({ waf: 0, limit: 0, backend: 0 });
  const [lastRun, setLastRun] = useState<LastRun | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  const spawnPackets = useCallback((results: RequestResult[], staggerMs: number) => {
    if (results.length === 0) return;
    const spawned: Packet[] = results.map((result, index) => ({
      key: `p-${result.id}`,
      decision: result.decision,
      status: result.status,
      lane: index % LANE_COUNT,
      delayMs: index * staggerMs,
    }));
    setPackets((prev) => [...prev, ...spawned].slice(-32));
    const lifetime = (spawned.length - 1) * staggerMs + 1700;
    const keys = new Set(spawned.map((packet) => packet.key));
    const timer = window.setTimeout(() => {
      setPackets((prev) => prev.filter((packet) => !keys.has(packet.key)));
    }, lifetime);
    timersRef.current.push(timer);
  }, []);

  const fireBatch = useCallback(
    async (requests: RequestInput[], label: string, busy: string, staggerMs: number) => {
      setBusyKey(busy);
      setError(null);
      try {
        const response = await simulateGateways(requests);
        await mutate({ state: response.state }, { revalidate: false });
        setLastRun({ label, results: response.results });
        spawnPackets(response.results, staggerMs);
        setPulse((prev) => ({
          waf: prev.waf + (response.results.some((r) => r.decision === "waf_blocked") ? 1 : 0),
          limit: prev.limit + (response.results.some((r) => r.decision === "rate_limited") ? 1 : 0),
          backend: prev.backend + (response.results.some((r) => r.decision === "allowed") ? 1 : 0),
        }));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Simulation request failed");
      } finally {
        setBusyKey(null);
      }
    },
    [mutate, spawnPackets],
  );

  const handleSend = useCallback(
    (input: RequestInput) => {
      const target = input.query ? `${input.path}?${input.query}` : input.path;
      void fireBatch([input], `${input.method} ${target} · ${input.ip}`, "manual", 0);
    },
    [fireBatch],
  );

  const handleDrill = useCallback(
    (kind: DrillKind) => {
      if (kind === "normal") {
        const ip = randomIp("198.51.100");
        void fireBatch(
          [{ ip, method: "GET", path: "/", query: "" }],
          `Normal request · ${ip}`,
          "normal",
          0,
        );
        return;
      }
      if (kind === "flood") {
        const ip = randomIp("203.0.113");
        const flood: RequestInput[] = Array.from({ length: FLOOD_SIZE }, () => ({
          ip,
          method: "GET",
          path: "/",
          query: "",
        }));
        void fireBatch(flood, `DDoS flood ×${FLOOD_SIZE} · ${ip}`, "flood", 42);
        return;
      }
      const ip = randomIp("198.51.100");
      void fireBatch(
        [{ ip, method: "GET", path: "/", query: "id=1' OR '1'='1" }],
        `SQL injection · ${ip}`,
        "sqli",
        0,
      );
    },
    [fireBatch],
  );

  const handleApplyPolicy = useCallback(
    async (next: Policy) => {
      setBusyKey("policy");
      setError(null);
      try {
        const response = await applyPolicy(next);
        await mutate({ state: response.state }, { revalidate: false });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not update policy");
      } finally {
        setBusyKey(null);
      }
    },
    [mutate],
  );

  const handleReset = useCallback(async () => {
    setBusyKey("reset");
    setError(null);
    try {
      const response = await resetGateway();
      await mutate({ state: response.state }, { revalidate: false });
      setLastRun(null);
      setPackets([]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reset zone");
    } finally {
      setBusyKey(null);
    }
  }, [mutate]);

  const counts = lastRun ? sumRun(lastRun.results) : null;
  const summary = lastRun ? summarizeRun(lastRun.results) : null;
  const lastResult = lastRun?.results[lastRun.results.length - 1];

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight">Live request pipeline</h2>
            <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-muted text-pretty">
              Client → Nginx gateway (WAF · rate limit) → FastAPI backend. Every
              request below runs through this same policy engine.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
            <span className="rounded border border-throttle/30 bg-throttle/10 px-1.5 py-0.5 text-throttle">
              {policy.ratePerSecond} r/s
            </span>
            <span className="rounded border border-border-strong bg-surface-2 px-1.5 py-0.5 text-muted">
              burst {policy.burst}
            </span>
            <span
              className={cn(
                "rounded border px-1.5 py-0.5",
                policy.wafEnabled
                  ? "border-block/30 bg-block/10 text-block"
                  : "border-border-strong bg-surface-2 text-faint",
              )}
            >
              WAF {policy.wafEnabled ? "on" : "off"}
            </span>
          </div>
        </header>

        <div className="p-2.5 sm:p-4">
          <PipelineBoard packets={packets} state={state} pulse={pulse} />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-4 py-3 sm:px-5">
          {lastRun && counts ? (
            <>
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="uppercase tracking-[0.12em] text-faint">last run</span>
                <span className="text-foreground">{lastRun.label}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <CountChip tone="allow" count={counts.allowed} label="allowed" />
                <CountChip tone="throttle" count={counts.rateLimited} label="rate-limited" />
                <CountChip tone="block" count={counts.wafBlocked} label="WAF blocked" />
              </div>
              <p className="w-full text-xs leading-relaxed text-muted text-pretty sm:ml-auto sm:w-auto sm:max-w-md sm:text-right">
                {summary}
              </p>
            </>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted">
              <MousePointerClick size={13} className="shrink-0 text-faint" aria-hidden="true" />
              Run a drill or send a request to watch packets cross the gateway gates.
            </p>
          )}
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-block/40 bg-block/10 px-3.5 py-2.5 text-xs text-block"
        >
          {error}
        </div>
      ) : null}

      <MetricTiles state={state} />
      <ThroughputStrip state={state} />

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-7">
          <RequestComposer
            busy={busyKey === "manual"}
            lastResult={lastResult}
            onSend={handleSend}
          />
          <Drills policy={policy} busyKey={busyKey} onRun={handleDrill} />
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-5">
          <PolicyPanel
            policy={state?.policy}
            busy={busyKey === "policy"}
            onApply={handleApplyPolicy}
          />
          <ZonePanel state={state} busy={busyKey === "reset"} onReset={handleReset} />
          <LogPanel logs={state?.logs ?? []} />
        </div>
      </div>
    </div>
  );
}
