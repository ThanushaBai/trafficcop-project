import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  Boxes,
  Cloud,
  Container,
  Gauge,
  Globe,
  Network,
  Route,
  Server,
  ShieldCheck,
} from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { DEFAULT_POLICY, renderNginxDirectives } from "@/lib/gateway/config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Architecture & deployment",
  description:
    "How Trafficoop is wired: every request passes through an Nginx gateway enforcing a regex WAF and a token bucket before it is proxied to a FastAPI backend that has no public route.",
};

const CAPABILITIES = [
  {
    feature: "Reverse-proxy isolation",
    detail:
      "The FastAPI backend sits behind an internal ClusterIP service, so it is unreachable from the public internet. The only way in is the Nginx gateway.",
  },
  {
    feature: "DDoS mitigation",
    detail:
      "A limit_req zone keyed on the client address runs a leaky bucket at the configured rate with burst slots. Back-to-back floods get HTTP 429.",
  },
  {
    feature: "Web application firewall",
    detail:
      "A regex on the query string blocks quotes, SQL comments, and encoded comment markers with HTTP 403 in the rewrite phase — before the proxy pass.",
  },
  {
    feature: "Production containerization",
    detail:
      "The backend runs on uvicorn behind the stock nginx:alpine image, which loads its policy from a mounted ConfigMap.",
  },
  {
    feature: "Cloud monitoring",
    detail:
      "AWS CloudWatch Container Insights collects cluster and per-pod CPU and memory metrics on the EKS cluster.",
  },
  {
    feature: "Image registry",
    detail:
      "AWS ECR stores the private trafficcop-backend:v1 image that the EKS deployment pulls.",
  },
];

type Hop = {
  icon: typeof Globe;
  title: string;
  meta: string;
  detail?: string;
  tone?: "neutral" | "allow" | "throttle" | "block";
  gates?: Array<{
    icon: typeof ShieldCheck;
    label: string;
    rule: string;
    tone: "block" | "throttle" | "allow";
  }>;
};

const HOPS: Hop[] = [
  {
    icon: Globe,
    title: "Attacker or normal user",
    meta: "Public internet",
    detail: "DDoS floods, SQL injection payloads, and legitimate requests all arrive here.",
  },
  {
    icon: Cloud,
    title: "AWS Elastic Load Balancer",
    meta: "Public entrypoint",
    detail: "Provisioned dynamically by EKS to front the gateway service.",
    tone: "neutral",
  },
  {
    icon: Network,
    title: "trafficcop-gateway-svc",
    meta: "NodePort 30081",
    detail: "Routes external traffic into the Nginx gateway pod.",
    tone: "neutral",
  },
  {
    icon: ShieldCheck,
    title: "Nginx API gateway",
    meta: "nginx:alpine · ConfigMap nginx-config",
    detail: "Every request passes three checks inside location /:",
    tone: "block",
    gates: [
      { icon: ShieldCheck, label: "WAF", rule: "if ($args ~* SQLi tokens) → 403", tone: "block" },
      { icon: Gauge, label: "Rate limit", rule: "limit_req burst=5 nodelay · 3 r/s → 429", tone: "throttle" },
      { icon: Route, label: "Proxy", rule: "proxy_pass http://trafficcop-backend-svc", tone: "allow" },
    ],
  },
  {
    icon: Route,
    title: "trafficcop-backend-svc",
    meta: "ClusterIP :80 → targetPort 8000",
    detail: "Internal only — no public route exists to the FastAPI deployment.",
    tone: "allow",
  },
  {
    icon: Server,
    title: "FastAPI backend",
    meta: "trafficcop-backend:v1 · uvicorn :8000",
    detail: "Serves GET / and GET /health behind the gateway.",
    tone: "allow",
  },
];

const TONE_RING: Record<NonNullable<Hop["tone"]>, string> = {
  neutral: "border-border-strong bg-surface-2 text-muted",
  allow: "border-allow/30 bg-allow/10 text-allow",
  throttle: "border-throttle/30 bg-throttle/10 text-throttle",
  block: "border-block/30 bg-block/10 text-block",
};

const GATE_TONE: Record<"block" | "throttle" | "allow", string> = {
  block: "border-block/25 bg-block/5 text-block",
  throttle: "border-throttle/25 bg-throttle/5 text-throttle",
  allow: "border-allow/25 bg-allow/5 text-allow",
};

const PLACEMENTS = [
  {
    icon: Container,
    title: "Kubernetes",
    detail:
      "Two workloads: the Nginx gateway exposed by a NodePort service, and the FastAPI backend on a ClusterIP service. Runs on K3s locally and on AWS EKS with two t3.small worker nodes.",
  },
  {
    icon: Boxes,
    title: "Build & registry",
    detail:
      "The backend is built from python:3.11-slim, served by uvicorn on :8000, and pushed to AWS ECR as trafficcop-backend:v1. The gateway uses the upstream nginx:alpine image.",
  },
  {
    icon: Activity,
    title: "Monitoring",
    detail:
      "AWS CloudWatch Container Insights watches the cluster and each pod. During a drill, CPU and memory climb on the gateway while the backend stays protected.",
  },
];

export default function ArchitecturePage() {
  const config = renderNginxDirectives(DEFAULT_POLICY);

  return (
    <>
      <SiteHeader active="architecture" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        <div className="flex flex-col gap-5 pb-3 pt-2 sm:pt-6">
          <p className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-muted">
            <span aria-hidden="true" className="inline-block size-[7px] bg-accent" />
            Architecture &amp; deployment
          </p>
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.04] tracking-[-0.035em] text-balance sm:text-5xl">
            How Trafficoop is put together.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted text-pretty sm:text-lg">
            Trafficoop keeps the backend off the public internet and forces every
            request through an Nginx gateway that enforces a token bucket and a
            regex-based WAF. Here is the deployed topology, the order every request
            is evaluated in, and what the gateway enforces.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              href="/console"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Open the live console
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link
              href="#topology"
              className="inline-flex h-10 items-center justify-center rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              See how the chain works
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section aria-labelledby="topology" className="min-w-0 lg:col-span-8">
            <h2 id="topology" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
              Request path
            </h2>
            <ol className="mt-3">
              {HOPS.map((hop, index) => {
                const Icon = hop.icon;
                return (
                  <li key={hop.title}>
                    <div className="flex items-start gap-3.5 rounded-lg border border-border bg-surface p-4">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-md border",
                          TONE_RING[hop.tone ?? "neutral"],
                        )}
                      >
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <h3 className="text-sm font-medium">{hop.title}</h3>
                          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                            {hop.meta}
                          </span>
                        </div>
                        {hop.detail ? (
                          <p className="mt-1 text-xs leading-relaxed text-muted text-pretty">
                            {hop.detail}
                          </p>
                        ) : null}
                        {hop.gates ? (
                          <ul className="mt-3 space-y-1.5">
                            {hop.gates.map((gate) => {
                              const GateIcon = gate.icon;
                              return (
                                <li
                                  key={gate.label}
                                  className={cn(
                                    "flex items-center gap-2.5 rounded-md border px-2.5 py-1.5 font-mono text-[11px]",
                                    GATE_TONE[gate.tone],
                                  )}
                                >
                                  <GateIcon size={12} aria-hidden="true" />
                                  <span className="font-medium uppercase tracking-wider">
                                    {gate.label}
                                  </span>
                                  <span className="break-all text-foreground/80">{gate.rule}</span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    </div>
                    {index < HOPS.length - 1 ? (
                      <div className="flex h-7 items-center justify-center" aria-hidden="true">
                        <ArrowDown size={14} className="text-faint" />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>

          <aside className="flex min-w-0 flex-col gap-4 lg:col-span-4">
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center gap-2">
                <Activity size={14} className="text-allow" aria-hidden="true" />
                <h2 className="text-sm font-medium">Observability</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted text-pretty">
                AWS CloudWatch Container Insights watches the EKS cluster and each
                pod. During a drill it showed CPU and memory climbing on the gateway
                while the backend stayed protected.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center gap-2">
                <Boxes size={14} className="text-throttle" aria-hidden="true" />
                <h2 className="text-sm font-medium">Registry</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted text-pretty">
                AWS ECR holds the private{" "}
                <span className="font-mono">trafficcop-backend:v1</span> image that the
                EKS deployment pulls. The gateway uses the upstream{" "}
                <span className="font-mono">nginx:alpine</span> image.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center gap-2">
                <Container size={14} className="text-muted" aria-hidden="true" />
                <h2 className="text-sm font-medium">Order of evaluation</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted text-pretty">
                Nginx runs the WAF rewrite rule before{" "}
                <span className="font-mono">limit_req</span> in the preaccess phase, so
                a malicious SQLi request is always answered with 403 — even during a
                flood. The console mirrors that order.
              </p>
            </div>
          </aside>
        </div>

        <section aria-labelledby="policy" className="mt-12">
          <div className="grid gap-5 lg:grid-cols-12 lg:gap-8">
            <div className="min-w-0 lg:col-span-5">
              <h2 id="policy" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
                The policy the gateway loads
              </h2>
              <p className="mt-3 text-2xl font-bold tracking-[-0.03em] text-balance">
                One location block decides every request.
              </p>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted text-pretty">
                The WAF rule runs before the rate limiter, and the proxy pass only
                happens if both let the request through. The console boots with this
                exact default and re-renders the config as you change it.
              </p>
              <Link
                href="/console"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                Tune the policy in the console
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <div className="min-w-0 lg:col-span-7">
              <div className="overflow-hidden rounded-lg border border-border bg-surface">
                <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                    default policy
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-allow">
                    WAF on
                  </span>
                </div>
                <pre className="scroll-slim overflow-x-auto bg-well px-4 py-3.5 font-mono text-[11px] leading-relaxed text-muted">
                  {config}
                </pre>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="capabilities" className="mt-12">
          <h2 id="capabilities" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            What the gateway enforces
          </h2>
          <dl className="mt-3 divide-y divide-border rounded-lg border border-border bg-surface">
            {CAPABILITIES.map((capability) => (
              <div
                key={capability.feature}
                className="grid gap-1 px-4 py-3.5 sm:grid-cols-[13rem_1fr] sm:gap-4 sm:px-5"
              >
                <dt className="text-sm font-medium">{capability.feature}</dt>
                <dd className="text-xs leading-relaxed text-muted text-pretty">
                  {capability.detail}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="placements" className="mt-12">
          <h2 id="placements" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            Deployment at a glance
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            {PLACEMENTS.map((placement) => {
              const Icon = placement.icon;
              return (
                <article
                  key={placement.title}
                  className="rounded-lg border border-border bg-surface p-4"
                >
                  <div className="flex items-center gap-2">
                    <Icon size={14} className="text-muted" aria-hidden="true" />
                    <h3 className="text-sm font-medium">{placement.title}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted text-pretty">
                    {placement.detail}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
