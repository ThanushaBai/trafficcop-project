"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Send } from "lucide-react";
import { QUERY_PRESETS } from "@/lib/gateway/config";
import type {
  RequestInput,
  RequestResult,
  StageKey,
  StageOutcome,
} from "@/lib/gateway/types";
import { decisionLabel, statusText } from "@/lib/gateway/format";
import { cn } from "@/lib/utils";
import { TONE_BADGE, TONE_DOT, TONE_TEXT, type Tone } from "./tones";

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;

const INPUT_CLASS =
  "h-9 w-full rounded-md border border-border-strong bg-surface-2 px-2.5 font-mono text-[13px] text-foreground placeholder:text-faint focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20";

const STAGE_LABELS: Record<StageKey, string> = {
  waf: "WAF",
  rate_limit: "Rate limit",
  backend: "Backend",
};

function stageTone(key: StageKey, outcome: StageOutcome): Tone {
  if (outcome === "pass") return "allow";
  if (outcome === "skip") return "neutral";
  return key === "rate_limit" ? "throttle" : "block";
}

function resultTone(decision: RequestResult["decision"], status: number): Tone {
  if (decision === "waf_blocked") return "block";
  if (decision === "rate_limited") return "throttle";
  return status < 400 ? "allow" : "neutral";
}

export function RequestComposer({
  busy,
  lastResult,
  error,
  onSend,
}: {
  busy: boolean;
  lastResult?: RequestResult;
  error?: string | null;
  onSend: (input: RequestInput) => void;
}) {
  const [ip, setIp] = useState("198.51.100.23");
  const [method, setMethod] = useState<"GET" | "POST">("GET");
  const [path, setPath] = useState("/");
  const [query, setQuery] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sourceIp = ip.trim();
    if (!IPV4.test(sourceIp)) {
      setFormError("Enter a valid IPv4 source address, e.g. 198.51.100.23");
      return;
    }
    setFormError(null);
    onSend({
      ip: sourceIp,
      method,
      path: path.trim() || "/",
      query: query.startsWith("?") ? query.slice(1) : query,
    });
  }

  return (
    <section
      id="request-composer"
      className="scroll-mt-24 rounded-lg border border-border bg-surface"
    >
      <header className="border-b border-border px-4 py-3.5 sm:px-5">
        <h2 className="text-sm font-semibold tracking-tight">Request composer</h2>
        <p className="mt-0.5 text-xs text-muted">
          Craft one request and inspect the decision at every gate.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-3 px-4 py-4 sm:px-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-12">
          <div className="col-span-2 min-w-0 sm:col-span-4">
            <label htmlFor="rc-ip" className="mb-1.5 block text-xs text-muted">
              Source IP
            </label>
            <input
              id="rc-ip"
              value={ip}
              onChange={(event) => setIp(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              inputMode="decimal"
              className={INPUT_CLASS}
            />
          </div>
          <div className="min-w-0 sm:col-span-2">
            <label htmlFor="rc-method" className="mb-1.5 block text-xs text-muted">
              Method
            </label>
            <select
              id="rc-method"
              value={method}
              onChange={(event) => setMethod(event.target.value as "GET" | "POST")}
              className={cn(INPUT_CLASS, "appearance-none pr-2")}
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
            </select>
          </div>
          <div className="min-w-0 sm:col-span-6">
            <label htmlFor="rc-path" className="mb-1.5 block text-xs text-muted">
              Path
            </label>
            <input
              id="rc-path"
              value={path}
              onChange={(event) => setPath(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label htmlFor="rc-query" className="mb-1.5 block text-xs text-muted">
            Query string <span className="font-mono text-faint">($args)</span>
          </label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[13px] text-faint"
            >
              ?
            </span>
            <input
              id="rc-query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              placeholder="id=42"
              className={cn(INPUT_CLASS, "pl-6")}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
              payloads
            </span>
            {QUERY_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setQuery(preset.value)}
                className="rounded border border-border bg-surface-2 px-2 py-1 font-mono text-[11px] text-muted transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {formError ? (
          <p role="alert" className="text-xs text-block">
            {formError}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs text-block">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Send size={14} aria-hidden="true" />
            )}
            Send request
          </button>
        </div>
      </form>

      <ResultInspector result={lastResult} />
    </section>
  );
}

function ResultInspector({ result }: { result?: RequestResult }) {
  if (!result) {
    return (
      <div className="border-t border-border px-4 py-4 sm:px-5">
        <p className="text-xs leading-relaxed text-faint">
          Send a request to inspect the decision from each gate — WAF, rate limiter,
          and the FastAPI backend.
        </p>
      </div>
    );
  }

  const tone = resultTone(result.decision, result.status);

  return (
    <div
      aria-live="polite"
      className="border-t border-border px-4 py-4 sm:px-5"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-xs font-medium tabular-nums",
            TONE_BADGE[tone],
          )}
        >
          <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", TONE_DOT[tone])} />
          {statusText(result.status)}
        </span>
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
          {decisionLabel(result.decision)}
        </span>
        <code className="font-mono text-xs text-muted break-all">
          {result.method} {result.target}
        </code>
        <span className="ml-auto whitespace-nowrap font-mono text-[11px] text-faint tabular-nums">
          {result.latencyMs} ms · bucket {result.bucketAfter.used}/{result.bucketAfter.capacity}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-muted text-pretty">{result.reason}</p>

      <ul className="mt-3 space-y-1.5">
        {result.stages.map((stage) => {
          const stageColor = stageTone(stage.key, stage.outcome);
          return (
            <li
              key={stage.key}
              className="flex items-start gap-2.5 rounded-md border border-border bg-surface-2 px-2.5 py-1.5"
            >
              <span
                aria-hidden="true"
                className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", TONE_DOT[stageColor])}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                    {STAGE_LABELS[stage.key]}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[10px] uppercase tracking-wider",
                      TONE_TEXT[stageColor],
                    )}
                  >
                    {stage.outcome}
                    {stage.durationMs > 0 ? (
                      <span className="ml-1.5 normal-case text-faint tabular-nums">
                        {stage.durationMs} ms
                      </span>
                    ) : null}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted break-words text-pretty">
                  {stage.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      {result.backend ? (
        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 rounded-md border border-border bg-surface-2 px-2.5 py-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">
            response body
          </span>
          <code className="font-mono text-[11px] text-allow break-all">
            {result.backend.body}
          </code>
        </div>
      ) : null}
    </div>
  );
}
