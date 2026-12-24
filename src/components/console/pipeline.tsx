import type { CSSProperties } from "react";
import { Gauge, Globe, Server, ShieldCheck } from "lucide-react";
import { DEFAULT_POLICY } from "@/lib/gateway/config";
import type { Decision, GatewayState, Policy } from "@/lib/gateway/types";
import { cn } from "@/lib/utils";

export type Packet = {
  key: string;
  decision: Decision;
  status: number;
  lane: number;
  delayMs: number;
};

export type Pulse = { waf: number; limit: number; backend: number };

const LANE_STEP = 26;
const LANE_TOP = 4;

/** Where a packet stops, measured from the track's left edge (right edge of the chip). */
const PACKET_STOP: Record<Decision, string> = {
  waf_blocked: "calc(34% - 10px)",
  rate_limited: "calc(68% - 10px)",
  allowed: "100%",
};

const PACKET_TONE: Record<Decision, string> = {
  allowed: "border-allow/50 bg-allow/15 text-allow",
  rate_limited: "border-throttle/50 bg-throttle/15 text-throttle",
  waf_blocked: "border-block/50 bg-block/15 text-block",
};

const PULSE_COLORS = {
  block: "color-mix(in srgb, var(--color-block) 40%, transparent)",
  throttle: "color-mix(in srgb, var(--color-throttle) 40%, transparent)",
  allow: "color-mix(in srgb, var(--color-allow) 40%, transparent)",
} as const;

function pulseStyle(pulseId: number, color: keyof typeof PULSE_COLORS): CSSProperties | undefined {
  if (pulseId <= 0) return undefined;
  return { "--pulse-color": PULSE_COLORS[color] } as CSSProperties;
}

export function PipelineBoard({
  packets,
  state,
  pulse,
}: {
  packets: Packet[];
  state?: GatewayState;
  pulse: Pulse;
}) {
  const policy: Policy = state?.policy ?? DEFAULT_POLICY;
  const metrics = state?.metrics;

  return (
    <div
      role="img"
      aria-label={`Request pipeline: client to WAF gate (${metrics?.wafBlocked ?? 0} blocked) to rate limiter gate (${metrics?.rateLimited ?? 0} limited) to FastAPI backend (${metrics?.backendHits ?? 0} served)`}
      className="relative h-[15.5rem] overflow-hidden rounded-lg border border-border bg-well"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(21,23,26,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(21,23,26,0.05) 1px, transparent 1px)",
          backgroundSize: "30px 30px",
        }}
      />

      <ClientNode />
      <BackendNode pulseId={pulse.backend} hits={metrics?.backendHits ?? 0} />

      <div className="absolute inset-x-[4.25rem] top-1/2 h-[104px] -translate-y-1/2 sm:inset-x-[7.75rem]">
        <div aria-hidden="true" className="absolute inset-0 rounded-md border border-border bg-surface/60" />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(to bottom, transparent 0 25px, rgba(21,23,26,0.04) 25px 26px)",
          }}
        />

        <Gate
          left="34%"
          icon={ShieldCheck}
          label="WAF"
          counter={`${metrics?.wafBlocked ?? 0} × 403`}
          pulseId={pulse.waf}
          pulseColor="block"
          iconClass="text-block"
          lineClass="border-block/40"
        />
        <Gate
          left="68%"
          icon={Gauge}
          label="Rate limit"
          shortLabel="Limit"
          counter={`${metrics?.rateLimited ?? 0} × 429`}
          sublabel={`${policy.ratePerSecond} r/s · burst ${policy.burst}`}
          pulseId={pulse.limit}
          pulseColor="throttle"
          iconClass="text-throttle"
          lineClass="border-throttle/40"
        />

        {packets.map((packet) => (
          <div
            key={packet.key}
            className={cn(
              "packet z-10 flex h-5 items-center justify-center rounded border px-1.5 font-mono text-[10px] font-medium tabular-nums",
              PACKET_TONE[packet.decision],
            )}
            style={
              {
                top: LANE_TOP + packet.lane * LANE_STEP,
                animationDelay: `${packet.delayMs}ms`,
                "--stop": PACKET_STOP[packet.decision],
              } as CSSProperties
            }
          >
            {packet.status}
          </div>
        ))}
      </div>
    </div>
  );
}

function ClientNode() {
  return (
    <div className="absolute left-2 top-1/2 z-10 flex w-12 -translate-y-1/2 flex-col items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-1 py-2 text-center sm:left-4 sm:w-[5.5rem] sm:px-2 sm:py-2.5">
      <Globe size={15} className="text-muted" aria-hidden="true" />
      <span className="font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-muted sm:text-[10px]">
        client
      </span>
      <span className="hidden font-mono text-[9px] leading-tight text-faint sm:block">
        public internet
      </span>
    </div>
  );
}

function BackendNode({ pulseId, hits }: { pulseId: number; hits: number }) {
  return (
    <div
      key={`backend-${pulseId}`}
      className={cn(
        "absolute right-2 top-1/2 z-10 flex w-12 -translate-y-1/2 flex-col items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-1 py-2 text-center sm:right-4 sm:w-[5.5rem] sm:px-2 sm:py-2.5",
        pulseId > 0 && "gate-pulse",
      )}
      style={pulseStyle(pulseId, "allow")}
    >
      <Server size={15} className="text-allow" aria-hidden="true" />
      <span className="font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-muted sm:text-[10px]">
        backend
      </span>
      <span className="font-mono text-[9px] text-faint tabular-nums sm:text-[10px]">
        <span className="hidden sm:inline">FastAPI · </span>
        {hits} hits
      </span>
    </div>
  );
}

function Gate({
  left,
  icon: Icon,
  label,
  shortLabel,
  counter,
  sublabel,
  pulseId,
  pulseColor,
  iconClass,
  lineClass,
}: {
  left: string;
  icon: typeof ShieldCheck;
  label: string;
  shortLabel?: string;
  counter: string;
  sublabel?: string;
  pulseId: number;
  pulseColor: keyof typeof PULSE_COLORS;
  iconClass: string;
  lineClass: string;
}) {
  return (
    <div
      className="pointer-events-none absolute top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5"
      style={{ left }}
    >
      <div
        key={`${label}-${pulseId}`}
        className={cn(
          "flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2 py-1.5 shadow-[0_1px_3px_rgba(21,23,26,0.08)]",
          pulseId > 0 && "gate-pulse",
        )}
        style={pulseStyle(pulseId, pulseColor)}
      >
        <Icon size={13} className={iconClass} aria-hidden="true" />
        <span className="whitespace-nowrap font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-foreground">
          {shortLabel ? (
            <>
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{label}</span>
            </>
          ) : (
            label
          )}
        </span>
      </div>
      <div aria-hidden="true" className={cn("h-[104px] w-px border-l border-dashed", lineClass)} />
      <div className="flex flex-col items-center gap-0.5">
        <span className="whitespace-nowrap rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted">
          {counter}
        </span>
        {sublabel ? (
          <span className="hidden whitespace-nowrap font-mono text-[9px] text-faint sm:block">
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
