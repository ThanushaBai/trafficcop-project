"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  DEFAULT_POLICY,
  POLICY_LIMITS,
  renderNginxDirectives,
} from "@/lib/gateway/config";
import type { Policy } from "@/lib/gateway/types";
import { cn } from "@/lib/utils";

const INPUT_CLASS =
  "h-9 w-full rounded-md border border-border-strong bg-surface-2 px-2.5 font-mono text-[13px] text-foreground focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20";

export function PolicyPanel({
  policy,
  busy,
  onApply,
}: {
  policy?: Policy;
  busy: boolean;
  onApply: (policy: Policy) => void;
}) {
  const liveKey = policy
    ? `${policy.ratePerSecond}|${policy.burst}|${policy.wafEnabled}`
    : "";

  // Draft edits are pinned to the server policy they were made against, so a
  // fresh server policy (poll or reload) naturally supersedes stale drafts.
  const [draft, setDraft] = useState<{
    key: string;
    rate: string;
    burst: string;
    waf: boolean;
  } | null>(null);
  const activeDraft = draft !== null && draft.key === liveKey ? draft : null;

  const rate = activeDraft ? activeDraft.rate : policy ? String(policy.ratePerSecond) : "";
  const burst = activeDraft ? activeDraft.burst : policy ? String(policy.burst) : "";
  const waf = activeDraft ? activeDraft.waf : (policy?.wafEnabled ?? true);

  function updateDraft(patch: { rate?: string; burst?: string; waf?: boolean }) {
    setDraft({
      key: liveKey,
      rate: patch.rate ?? rate,
      burst: patch.burst ?? burst,
      waf: patch.waf ?? waf,
    });
  }

  const rateNum = rate.trim() === "" ? NaN : Number(rate);
  const burstNum = burst.trim() === "" ? NaN : Number(burst);
  const rateValid =
    Number.isInteger(rateNum) &&
    rateNum >= POLICY_LIMITS.rateMin &&
    rateNum <= POLICY_LIMITS.rateMax;
  const burstValid =
    Number.isInteger(burstNum) &&
    burstNum >= POLICY_LIMITS.burstMin &&
    burstNum <= POLICY_LIMITS.burstMax;
  const dirty =
    policy !== undefined &&
    (rateNum !== policy.ratePerSecond ||
      burstNum !== policy.burst ||
      waf !== policy.wafEnabled);
  const inputsValid = rateValid && burstValid;
  const preview: Policy = inputsValid
    ? { ratePerSecond: rateNum, burst: burstNum, wafEnabled: waf }
    : (policy ?? DEFAULT_POLICY);

  const config = renderNginxDirectives(preview);

  return (
    <section className="rounded-lg border border-border bg-surface">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Policy</h2>
          <p className="mt-0.5 text-xs text-muted">
            Applied to the gateway config on reload.
          </p>
        </div>
        {dirty ? (
          <span className="rounded border border-throttle/40 bg-throttle/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-throttle">
            unapplied
          </span>
        ) : null}
      </header>

      <div className="space-y-4 px-4 py-4 sm:px-5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="policy-rate" className="mb-1.5 block text-xs text-muted">
              Rate <span className="font-mono text-faint">(req/s)</span>
            </label>
            <input
              id="policy-rate"
              type="number"
              inputMode="numeric"
              min={POLICY_LIMITS.rateMin}
              max={POLICY_LIMITS.rateMax}
              step={1}
              value={rate}
              onChange={(event) => updateDraft({ rate: event.target.value })}
              aria-invalid={!rateValid}
              className={cn(INPUT_CLASS, !rateValid && "border-block/60")}
            />
            <p className="mt-1 font-mono text-[10px] text-faint">
              {POLICY_LIMITS.rateMin}–{POLICY_LIMITS.rateMax} r/s · bucket refill
            </p>
          </div>
          <div>
            <label htmlFor="policy-burst" className="mb-1.5 block text-xs text-muted">
              Burst <span className="font-mono text-faint">(requests)</span>
            </label>
            <input
              id="policy-burst"
              type="number"
              inputMode="numeric"
              min={POLICY_LIMITS.burstMin}
              max={POLICY_LIMITS.burstMax}
              step={1}
              value={burst}
              onChange={(event) => updateDraft({ burst: event.target.value })}
              aria-invalid={!burstValid}
              className={cn(INPUT_CLASS, !burstValid && "border-block/60")}
            />
            <p className="mt-1 font-mono text-[10px] text-faint">
              {POLICY_LIMITS.burstMin}–{POLICY_LIMITS.burstMax} · {inputsValid ? `${burstNum + 1} immediate slots` : "burst + 1 slots"}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface-2 px-3 py-2.5">
          <div>
            <label htmlFor="policy-waf" className="text-sm font-medium">
              WAF rule
            </label>
            <p className="mt-0.5 text-xs text-muted">
              Regex block on SQL injection tokens in <span className="font-mono">$args</span>
            </p>
          </div>
          <button
            id="policy-waf"
            type="button"
            role="switch"
            aria-checked={waf}
            aria-label="WAF rule enabled"
            onClick={() => updateDraft({ waf: !waf })}
            className={cn(
              "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              waf ? "border-block/50 bg-block/25" : "border-border-strong bg-surface-3",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "inline-block h-3.5 w-3.5 rounded-full transition-transform",
                waf ? "translate-x-[18px] bg-block" : "translate-x-0.5 bg-faint",
              )}
            />
          </button>
        </div>

        {policy && !inputsValid ? (
          <p role="alert" className="text-xs text-block">
            Rate and burst must be whole numbers within the allowed ranges.
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={!dirty || !inputsValid || busy || !policy}
            onClick={() => {
              if (!inputsValid) return;
              onApply({ ratePerSecond: rateNum, burst: burstNum, wafEnabled: waf });
            }}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : null}
            Apply policy
          </button>
          <span className="font-mono text-[10px] text-faint">
            flushes zone buckets on apply
          </span>
        </div>

        <div className="overflow-hidden rounded-md border border-border bg-well">
          <div className="flex items-center justify-between border-b border-border px-2.5 py-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
              gateway.yaml → nginx.conf
            </span>
            {dirty ? (
              <span className="font-mono text-[10px] text-throttle">pending apply</span>
            ) : (
              <span className="font-mono text-[10px] text-faint">live</span>
            )}
          </div>
          <pre className="scroll-slim overflow-x-auto px-2.5 py-2.5 font-mono text-[11px] leading-relaxed text-muted">
            {config}
          </pre>
        </div>
      </div>
    </section>
  );
}
