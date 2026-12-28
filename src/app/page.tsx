import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gauge, Server, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TONE_BADGE, TONE_DOT, TONE_TEXT } from "@/components/console/tones";
import { DEFAULT_POLICY, renderNginxDirectives } from "@/lib/gateway/config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Trafficoop — API Gateway Control Plane" },
  description:
    "Trafficoop puts an Nginx-style gateway in front of a FastAPI backend: a regex WAF and a token bucket stop floods and SQL injection at the edge. Open the live console to fire traffic and tune the policy.",
};

const SAMPLE_LOG = [
  {
    time: "12:04:07",
    ip: "198.51.100.23",
    request: "GET /?id=42",
    status: "200",
    verdict: "allowed",
    tone: "allow",
  },
  {
    time: "12:04:07",
    ip: "203.0.113.7",
    request: "GET / ×20",
    status: "429",
    verdict: "rate limited",
    tone: "throttle",
  },
  {
    time: "12:04:08",
    ip: "198.51.100.12",
    request: "GET /?id=1' OR '1'='1",
    status: "403",
    verdict: "WAF blocked",
    tone: "block",
  },
] as const;

const GATES = [
  {
    step: "01",
    icon: ShieldCheck,
    title: "Regex WAF",
    verdict: "403",
    tone: "block",
    rule: "if ($args ~* ...) { return 403; }",
    detail:
      "Quotes, SQL comment markers, and their URL-encoded variants in the query string are rejected during the rewrite phase. The backend is never contacted.",
  },
  {
    step: "02",
    icon: Gauge,
    title: "Token bucket",
    verdict: "429",
    tone: "throttle",
    rule: "limit_req zone=mylimit burst=5 nodelay;",
    detail:
      "Each source IP gets burst + 1 immediate slots and refills at the configured rate. In a 20-request flood from one IP, 6 are admitted and 14 are rejected.",
  },
  {
    step: "03",
    icon: Server,
    title: "Proxy to FastAPI",
    verdict: "200",
    tone: "allow",
    rule: "proxy_pass http://trafficcop-backend-svc;",
    detail:
      "Only a request that clears both gates reaches the backend, which sits on an internal service with no public route.",
  },
] as const;

const TONE_RING: Record<(typeof GATES)[number]["tone"], string> = {
  block: "border-block/30 bg-block/10 text-block",
  throttle: "border-throttle/30 bg-throttle/10 text-throttle",
  allow: "border-allow/30 bg-allow/10 text-allow",
};

export default function LandingPage() {
  const policy = DEFAULT_POLICY;
  const config = renderNginxDirectives(policy);
  const specs = [
    { label: "WAF", value: "regex on $args → 403" },
    { label: "Bucket", value: `${policy.ratePerSecond} r/s · burst ${policy.burst} → 429` },
    { label: "Backend", value: "FastAPI · internal only" },
  ];

  return (
    <>
      <SiteHeader active="home" />
      <main className="flex-1">
        <section aria-labelledby="hero-title" className="border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:pb-24 lg:pt-20">
            <div className="min-w-0 lg:col-span-7">
              <p className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-muted">
                <span aria-hidden="true" className="inline-block size-[7px] bg-accent" />
                API gateway control plane
              </p>
              <h1
                id="hero-title"
                className="mt-5 text-5xl font-bold leading-[1.02] tracking-[-0.04em] text-balance sm:text-6xl lg:text-7xl"
              >
                Nothing reaches your API without a verdict.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted text-pretty sm:text-lg">
                Trafficoop puts an Nginx-style gate in front of a FastAPI backend — a
                regex WAF, then a token bucket. Floods and SQL injection payloads stop
                at the edge; clean requests are proxied. The console runs the same
                policy engine live in your session, so you can fire traffic at it and
                watch every gate decide.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <Link
                  href="/console"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Open the live console
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link
                  href="/architecture"
                  className="inline-flex h-11 items-center justify-center rounded-md border border-border-strong bg-surface px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  How the chain works
                </Link>
              </div>
              <dl className="mt-9 flex flex-wrap gap-x-7 gap-y-3 border-t border-border pt-6 font-mono text-[11px]">
                {specs.map((spec) => (
                  <div key={spec.label} className="flex items-baseline gap-2">
                    <dt className="uppercase tracking-[0.14em] text-faint">{spec.label}</dt>
                    <dd className="text-muted">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="min-w-0 lg:col-span-5">
              <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-[0_1px_2px_rgba(21,23,26,0.05)]">
                <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                    gateway.log
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-allow">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-allow" />
                    live engine
                  </span>
                </header>
                <ul className="divide-y divide-border bg-well font-mono text-[11px] leading-relaxed">
                  {SAMPLE_LOG.map((row) => (
                    <li key={row.ip} className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                        <span className="text-muted">
                          {row.time} · {row.ip}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[10px] tabular-nums",
                            TONE_BADGE[row.tone],
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn("h-1.5 w-1.5 rounded-full", TONE_DOT[row.tone])}
                          />
                          {row.status} {row.verdict}
                        </span>
                      </div>
                      <code className="mt-1 block break-all text-foreground">
                        {row.request}
                      </code>
                    </li>
                  ))}
                </ul>
                <footer className="border-t border-border px-4 py-2.5 font-mono text-[10px] text-faint">
                  policy: {policy.ratePerSecond} r/s · burst {policy.burst} · WAF on
                </footer>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="gates-title" className="border-b border-border">
          <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="min-w-0 lg:col-span-5">
                <h2
                  id="gates-title"
                  className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-muted"
                >
                  Order of evaluation
                </h2>
                <p className="mt-4 text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-balance sm:text-4xl">
                  WAF first, bucket second, proxy last.
                </p>
                <p className="mt-4 text-sm leading-relaxed text-muted text-pretty sm:text-base">
                  Nginx answers a bad query string in the rewrite phase, before{" "}
                  <code className="font-mono text-[0.9em] text-foreground">limit_req</code>{" "}
                  runs in preaccess. So an injection attempt is a 403 even in the middle
                  of a flood — and a request only reaches FastAPI after clearing both
                  gates.
                </p>
                <div className="mt-6 overflow-hidden rounded-lg border border-border bg-surface">
                  <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                      default policy
                    </span>
                    <span className="font-mono text-[10px] text-faint">
                      gateway.yaml → nginx.conf
                    </span>
                  </div>
                  <pre className="scroll-slim overflow-x-auto bg-well px-3.5 py-3 font-mono text-[11px] leading-relaxed text-muted">
                    {config}
                  </pre>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-faint text-pretty">
                  The console boots with this policy and re-renders it live as you tune
                  the bucket or toggle the WAF.
                </p>
              </div>

              <ol className="flex min-w-0 flex-col gap-3 lg:col-span-7">
                {GATES.map((gate) => {
                  const Icon = gate.icon;
                  return (
                    <li
                      key={gate.title}
                      className="rounded-lg border border-border bg-surface p-4 sm:p-5"
                    >
                      <div className="flex items-start gap-4">
                        <span
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-medium tabular-nums",
                            TONE_RING[gate.tone],
                          )}
                        >
                          {gate.step}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                            <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
                              <Icon
                                size={15}
                                className={TONE_TEXT[gate.tone]}
                                aria-hidden="true"
                              />
                              {gate.title}
                            </h3>
                            <span
                              className={cn(
                                "rounded border px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                                TONE_BADGE[gate.tone],
                              )}
                            >
                              {gate.verdict}
                            </span>
                          </div>
                          <code className="mt-2 block break-words font-mono text-xs text-foreground/80">
                            {gate.rule}
                          </code>
                          <p className="mt-2 text-sm leading-relaxed text-muted text-pretty">
                            {gate.detail}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>

        <section aria-labelledby="cta-title" className="bg-foreground text-background">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-7 px-4 py-12 sm:px-6 md:flex-row md:items-end lg:px-8 lg:py-16">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-background/60">
                No setup · runs in the console
              </p>
              <h2
                id="cta-title"
                className="mt-3 text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-balance sm:text-4xl"
              >
                Fire a flood. Post an injection. See what the gate does.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-background/70 text-pretty sm:text-base">
                The console starts on the default policy — 3 r/s, burst 5, WAF on — and
                lets you change it on the spot. Every request is decided by the same
                token bucket and regex rule described here.
              </p>
            </div>
            <Link
              href="/console"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-background/60 focus-visible:ring-offset-2 focus-visible:ring-offset-foreground"
            >
              Open the live console
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
