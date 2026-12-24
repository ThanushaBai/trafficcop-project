import type { GatewayState } from "@/lib/gateway/types";
import { formatCount, formatUptime } from "@/lib/gateway/format";
import { cn } from "@/lib/utils";

function share(part: number, total: number): number | undefined {
  if (total <= 0) return undefined;
  return (part / total) * 100;
}

function Tile({
  label,
  dotClass,
  value,
  sub,
  sharePct,
  barClass,
  children,
}: {
  label: string;
  dotClass?: string;
  value: string;
  sub: string;
  sharePct?: number;
  barClass?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-surface px-4 py-3.5">
      <div className="flex items-center gap-1.5">
        {dotClass ? (
          <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", dotClass)} />
        ) : null}
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
          {label}
        </span>
      </div>
      <div className="font-mono text-[26px] font-medium leading-none tabular-nums sm:text-3xl">
        {value}
      </div>
      <div className="text-xs text-faint">{sub}</div>
      {typeof sharePct === "number" ? (
        <div
          aria-hidden="true"
          className="mt-1 h-1 w-full overflow-hidden rounded-full bg-surface-3"
        >
          <div
            className={cn("h-full rounded-full transition-[width] duration-500", barClass)}
            style={{ width: `${Math.min(100, sharePct)}%` }}
          />
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function MetricTiles({ state }: { state?: GatewayState }) {
  const metrics = state?.metrics;
  const total = metrics?.total ?? 0;
  const allowed = metrics?.allowed ?? 0;
  const limited = metrics?.rateLimited ?? 0;
  const blocked = metrics?.wafBlocked ?? 0;
  const dash = "—";

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile
        label="Total requests"
        value={metrics ? formatCount(total) : dash}
        sub={metrics ? `uptime ${formatUptime(metrics.uptimeMs)} · since zone start` : "connecting to gateway"}
      >
        <div
          aria-hidden="true"
          className="mt-1 flex h-1 w-full overflow-hidden rounded-full bg-surface-3"
        >
          {allowed > 0 ? (
            <div className="h-full bg-allow" style={{ width: `${(allowed / total) * 100}%` }} />
          ) : null}
          {limited > 0 ? (
            <div
              className="h-full bg-throttle"
              style={{ width: `${(limited / total) * 100}%` }}
            />
          ) : null}
          {blocked > 0 ? (
            <div className="h-full bg-block" style={{ width: `${(blocked / total) * 100}%` }} />
          ) : null}
        </div>
      </Tile>
      <Tile
        label="Reached backend"
        dotClass="bg-allow"
        value={metrics ? formatCount(allowed) : dash}
        sub="200 OK · trafficcop-backend-svc"
        sharePct={metrics ? share(allowed, total) : undefined}
        barClass="bg-allow"
      />
      <Tile
        label="Rate limited"
        dotClass="bg-throttle"
        value={metrics ? formatCount(limited) : dash}
        sub="429 · limit_req zone=mylimit"
        sharePct={metrics ? share(limited, total) : undefined}
        barClass="bg-throttle"
      />
      <Tile
        label="WAF blocked"
        dotClass="bg-block"
        value={metrics ? formatCount(blocked) : dash}
        sub="403 · regex on $args"
        sharePct={metrics ? share(blocked, total) : undefined}
        barClass="bg-block"
      />
    </div>
  );
}

const MAX_BAR_PX = 56;

export function ThroughputStrip({ state }: { state?: GatewayState }) {
  const timeline = state?.timeline ?? [];
  const maxBin = timeline.reduce(
    (max, bin) => Math.max(max, bin.allowed + bin.rateLimited + bin.wafBlocked),
    0,
  );
  const scale = Math.max(1, maxBin);
  const totalAllowed = timeline.reduce((sum, bin) => sum + bin.allowed, 0);
  const totalLimited = timeline.reduce((sum, bin) => sum + bin.rateLimited, 0);
  const totalBlocked = timeline.reduce((sum, bin) => sum + bin.wafBlocked, 0);

  return (
    <section
      aria-label="Throughput over the last 60 seconds"
      className="rounded-xl border border-border bg-surface px-4 py-3.5 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
          Throughput · last 60 s
        </h2>
        <ul className="flex items-center gap-3 font-mono text-[10px] text-faint">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-allow" />
            allowed
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-throttle" />
            rate-limited
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-block" />
            WAF blocked
          </li>
        </ul>
      </div>

      <div
        role="img"
        aria-label={`Per-second traffic for the last 60 seconds: ${totalAllowed} allowed, ${totalLimited} rate-limited, ${totalBlocked} WAF blocked`}
        className="mt-3 flex h-16 items-end gap-[3px]"
      >
        {timeline.length === 0
          ? Array.from({ length: 60 }, (_, i) => (
              <span key={i} aria-hidden="true" className="h-px flex-1 bg-border" />
            ))
          : timeline.map((bin) => {
              const time = new Date(bin.t * 1000).toISOString().slice(11, 19);
              const segments = [
                { value: bin.allowed, cls: "bg-allow/85", name: "allowed" },
                { value: bin.rateLimited, cls: "bg-throttle/85", name: "rate-limited" },
                { value: bin.wafBlocked, cls: "bg-block/85", name: "WAF blocked" },
              ];
              return (
                <div
                  key={bin.t}
                  title={`${time} UTC — ${bin.allowed} allowed · ${bin.rateLimited} rate-limited · ${bin.wafBlocked} WAF blocked`}
                  className="flex h-full flex-1 flex-col justify-end gap-[2px]"
                >
                  {segments.map((segment) =>
                    segment.value > 0 ? (
                      <span
                        key={segment.name}
                        aria-hidden="true"
                        className={cn("block w-full rounded-t-[2px]", segment.cls)}
                        style={{
                          height: `${Math.max(3, Math.round((segment.value / scale) * MAX_BAR_PX))}px`,
                        }}
                      />
                    ) : null,
                  )}
                  <span aria-hidden="true" className="block h-px w-full bg-border" />
                </div>
              );
            })}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-faint">
        <span>60s ago</span>
        <span>now</span>
      </div>
    </section>
  );
}
