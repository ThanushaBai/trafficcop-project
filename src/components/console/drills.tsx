"use client";

import { Activity, ArrowRight, Loader2, ShieldAlert, Waves, type LucideIcon } from "lucide-react";
import type { Policy } from "@/lib/gateway/types";
import { cn } from "@/lib/utils";

export type DrillKind = "normal" | "flood" | "sqli";

type Drill = {
  kind: DrillKind;
  title: string;
  description: string;
  action: string;
  icon: LucideIcon;
  iconClass: string;
  buttonHover: string;
};

function buildDrills(policy: Policy): Drill[] {
  const admitted = policy.burst + 1;
  return [
    {
      kind: "normal",
      title: "Normal request",
      description:
        "One clean GET / from a fresh source IP. Passes the WAF, takes a slot from the bucket, and reaches FastAPI.",
      action: "Send normal traffic",
      icon: Activity,
      iconClass: "border-allow/30 bg-allow/10 text-allow",
      buttonHover: "hover:border-allow/60 hover:text-allow",
    },
    {
      kind: "flood",
      title: "DDoS flood ×20",
      description: `20 back-to-back GET / from a single IP. Burst ${policy.burst} admits ${admitted} immediately; the rest are rejected with 429.`,
      action: "Launch flood ×20",
      icon: Waves,
      iconClass: "border-throttle/30 bg-throttle/10 text-throttle",
      buttonHover: "hover:border-throttle/60 hover:text-throttle",
    },
    {
      kind: "sqli",
      title: "SQL injection",
      description:
        "GET /?id=1' OR '1'='1. The WAF regex catches the quote in $args and returns 403 before the proxy.",
      action: "Fire SQLi payload",
      icon: ShieldAlert,
      iconClass: "border-block/30 bg-block/10 text-block",
      buttonHover: "hover:border-block/60 hover:text-block",
    },
  ];
}

export function Drills({
  policy,
  busyKey,
  onRun,
}: {
  policy: Policy;
  busyKey: string | null;
  onRun: (kind: DrillKind) => void;
}) {
  const drills = buildDrills(policy);
  const anyBusy = busyKey !== null;

  return (
    <section className="rounded-xl border border-border bg-surface">
      <header className="border-b border-border px-4 py-3.5 sm:px-5">
        <h2 className="text-sm font-semibold tracking-tight">Attack drills</h2>
        <p className="mt-0.5 text-xs text-muted">
          Reproduce the proof-of-concept drills against the live policy engine.
        </p>
      </header>
      <ul className="divide-y divide-border">
        {drills.map((drill) => {
          const Icon = drill.icon;
          const isBusy = busyKey === drill.kind;
          return (
            <li
              key={drill.kind}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5"
            >
              <div className="flex flex-1 items-start gap-3">
                <span
                  className={cn(
                    "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border",
                    drill.iconClass,
                  )}
                >
                  <Icon size={15} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-medium">{drill.title}</h3>
                  <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-muted text-pretty">
                    {drill.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRun(drill.kind)}
                disabled={anyBusy}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-md border border-border-strong bg-surface-2 px-3 text-xs font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-throttle/40 disabled:cursor-not-allowed disabled:opacity-50 sm:self-center",
                  !anyBusy && drill.buttonHover,
                )}
              >
                {isBusy ? (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                ) : null}
                {drill.action}
                {!isBusy ? <ArrowRight size={13} aria-hidden="true" /> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
