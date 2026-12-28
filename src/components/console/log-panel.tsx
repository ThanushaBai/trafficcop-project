import type { LogEntry } from "@/lib/gateway/types";
import { decisionTag } from "@/lib/gateway/format";
import { cn } from "@/lib/utils";
import { decisionTone, TONE_TEXT } from "./tones";

const VISIBLE_ENTRIES = 80;

export function LogPanel({ logs }: { logs: LogEntry[] }) {
  const entries = logs.slice(0, VISIBLE_ENTRIES);

  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight">Gateway log</h2>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-allow">
            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-allow opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-allow" />
            </span>
            live
          </span>
        </div>
        <span className="font-mono text-[10px] text-faint tabular-nums">
          {logs.length} {logs.length === 1 ? "entry" : "entries"}
        </span>
      </header>

      <div
        role="log"
        aria-label="Gateway access log, newest first"
        className={cn(
          "scroll-slim overflow-y-auto bg-well",
          entries.length > 0 && "h-[19rem]",
        )}
      >
        {entries.length === 0 ? (
          <p className="px-4 py-8 text-center font-mono text-[11px] text-faint">
            No traffic yet — the access log is empty.
          </p>
        ) : (
          <ul>
            {entries.map((entry) => {
              if (entry.decision === "system") {
                return (
                  <li
                    key={entry.id}
                    className="log-in border-b border-border/60 px-3.5 py-1.5 font-mono text-[11px] leading-relaxed break-all text-throttle"
                  >
                    <span className="text-faint">{entry.time} </span># {entry.reason}
                  </li>
                );
              }
              const tone = decisionTone(entry.decision);
              return (
                <li
                  key={entry.id}
                  title={entry.log}
                  className="log-in border-b border-border/60 px-3.5 py-1.5 font-mono text-[11px] leading-relaxed break-all"
                >
                  <span className="text-faint">{entry.time} </span>
                  <span className="text-muted">{entry.ip} </span>
                  <span className="text-foreground">&quot;{entry.requestLine}&quot; </span>
                  <span className={cn("font-medium tabular-nums", TONE_TEXT[tone])}>
                    {entry.status}
                  </span>{" "}
                  <span className={cn("uppercase", TONE_TEXT[tone])}>
                    [{decisionTag(entry.decision)}]
                  </span>
                  <span className="mt-0.5 block text-faint">{entry.reason}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
