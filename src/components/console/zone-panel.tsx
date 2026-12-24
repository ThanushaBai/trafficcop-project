"use client";

import { Loader2, RotateCcw } from "lucide-react";
import type { GatewayState } from "@/lib/gateway/types";
import { cn } from "@/lib/utils";

export function ZonePanel({
  state,
  busy,
  onReset,
}: {
  state?: GatewayState;
  busy: boolean;
  onReset: () => void;
}) {
  const buckets = state?.buckets ?? [];
  const capacity = state ? state.policy.burst + 1 : 0;

  return (
    <section className="rounded-xl border border-border bg-surface">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Rate-limit zone</h2>
          <p className="mt-0.5 font-mono text-[10px] text-faint">
            zone=mylimit 10m · key=$binary_remote_addr
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          disabled={busy}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border-strong bg-surface-2 px-2.5 text-xs text-muted transition-colors hover:border-block/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-throttle/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? (
            <Loader2 size={12} className="animate-spin" aria-hidden="true" />
          ) : (
            <RotateCcw size={12} aria-hidden="true" />
          )}
          Flush
        </button>
      </header>

      <div className="px-4 py-4 sm:px-5">
        {buckets.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-faint">
            Zone is idle — no bucket holds tokens right now. Fire traffic to fill one.
          </p>
        ) : (
          <ul className="space-y-2">
            {buckets.map((bucket) => {
              const fillPct = Math.min(100, (bucket.used / bucket.capacity) * 100);
              return (
                <li
                  key={bucket.ip}
                  className="rounded-md border border-border/70 bg-background/40 px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="text-foreground">{bucket.ip}</span>
                    <span className="text-muted tabular-nums">
                      {bucket.used > 0 ? bucket.used.toFixed(1) : "0"}/{bucket.capacity} slots
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width] duration-500",
                          bucket.freeSlots > 0 ? "bg-allow" : "bg-throttle",
                        )}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                    {bucket.nextSlotInMs !== null ? (
                      <span className="whitespace-nowrap font-mono text-[10px] text-throttle tabular-nums">
                        full · next in {(bucket.nextSlotInMs / 1000).toFixed(1)}s
                      </span>
                    ) : (
                      <span className="whitespace-nowrap font-mono text-[10px] text-faint tabular-nums">
                        {bucket.freeSlots} free
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-faint">
          Each IP gets {capacity > 0 ? capacity : "burst + 1"} immediate slots. Excess
          drains at the configured rate, and blocked requests never take a slot.
        </p>
      </div>
    </section>
  );
}
