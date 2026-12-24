import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { readFileSync } from "node:fs";
import { join } from "node:path";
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
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { cn } from "@/lib/utils";

import architectureDiagram from "../../../screenshots/00-architecture.png";
import normalRequest from "../../../screenshots/01-normal-request.png";
import ddosAttack from "../../../screenshots/02-ddos-attack.png";
import wafBlock from "../../../screenshots/03-waf-block.png";
import gatewayLogs from "../../../screenshots/04-gateway-logs.png";
import awsCurlProof from "../../../screenshots/aws-curl-proof.png";
import awsEksConsole from "../../../screenshots/aws-eks-console.png";
import awsCloudwatchCluster from "../../../screenshots/aws-cloudwatch-cluster.png";
import awsCloudwatchPods from "../../../screenshots/aws-cloudwatch-pods.png";

export const metadata: Metadata = {
  title: "Architecture & deployment",
  description:
    "How Trafficoop is wired: AWS ELB to an Nginx gateway enforcing a 3 req/s token bucket and a regex WAF, proxying to a hidden FastAPI backend on Kubernetes (K3s / AWS EKS), with the manifests straight from the repository.",
};

function readRepoFile(name: string): string {
  try {
    return readFileSync(join(process.cwd(), name), "utf8").trimEnd();
  } catch {
    return "";
  }
}

const MANIFESTS = [
  {
    name: "gateway.yaml",
    note: "ConfigMap (rate limit + WAF) · Deployment · NodePort service",
    code: readRepoFile("gateway.yaml"),
  },
  {
    name: "backend.yaml",
    note: "FastAPI Deployment · internal ClusterIP service",
    code: readRepoFile("backend.yaml"),
  },
  {
    name: "nginx.conf",
    note: "Standalone local gateway config — rate limit only, no WAF rule",
    code: readRepoFile("nginx.conf"),
  },
  {
    name: "api.py",
    note: "The protected FastAPI app behind the gateway",
    code: readRepoFile("api.py"),
  },
  {
    name: "redis.yaml",
    note: "Redis Deployment + ClusterIP service present in the repo; not wired into the gateway ConfigMap",
    code: readRepoFile("redis.yaml"),
  },
];

const CAPABILITIES = [
  {
    feature: "Reverse-proxy isolation",
    detail:
      "The FastAPI backend sits behind a ClusterIP service, so it is unreachable from the public internet. The only way in is the Nginx gateway.",
  },
  {
    feature: "DDoS mitigation",
    detail:
      "limit_req_zone keyed on $binary_remote_addr runs a leaky bucket at 3 r/s with burst=5 nodelay. Back-to-back floods get HTTP 429.",
  },
  {
    feature: "Web application firewall",
    detail:
      "A regex on $args blocks quotes, SQL comments, and encoded comment markers with HTTP 403 in the rewrite phase — before the proxy pass.",
  },
  {
    feature: "Production containerization",
    detail:
      "The backend is built from python:3.11-slim and served by uvicorn on :8000; the gateway runs the stock nginx:alpine image with a mounted ConfigMap.",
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

const POC_SHOTS: Array<{ image: StaticImageData; title: string; caption: string }> = [
  {
    image: normalRequest,
    title: "Normal traffic · 200 OK",
    caption:
      "A clean request passes the WAF and the rate limit, then the gateway proxies it to FastAPI.",
  },
  {
    image: ddosAttack,
    title: "DDoS drill · 429",
    caption:
      "20 rapid requests hit the token bucket. Six are admitted, the remaining 14 are rejected with 429 Too Many Requests.",
  },
  {
    image: wafBlock,
    title: "SQL injection · 403",
    caption:
      "A malicious payload (?id=1' OR '1'='1) is caught by the WAF regex and blocked with 403 before reaching the backend.",
  },
  {
    image: gatewayLogs,
    title: "Gateway logs",
    caption:
      "Nginx access logs record the client IP, status, and the reason for each block.",
  },
];

const CLOUD_SHOTS: Array<{ image: StaticImageData; title: string; caption: string }> = [
  {
    image: awsCurlProof,
    title: "Public end-to-end proof",
    caption: "Curling the gateway through the AWS ELB endpoint from outside the cluster.",
  },
  {
    image: awsEksConsole,
    title: "AWS EKS console",
    caption: "Managed Kubernetes cluster running two t3.small worker nodes.",
  },
  {
    image: awsCloudwatchCluster,
    title: "CloudWatch · cluster",
    caption: "Container Insights cluster overview with CPU and memory utilisation.",
  },
  {
    image: awsCloudwatchPods,
    title: "CloudWatch · pods",
    caption: "Per-pod CPU and memory metrics captured during the DDoS drill.",
  },
];

type Hop = {
  icon: typeof Globe;
  title: string;
  meta: string;
  detail?: string;
  tone?: "neutral" | "allow" | "throttle" | "block";
  gates?: Array<{ icon: typeof ShieldCheck; label: string; rule: string; tone: "block" | "throttle" | "allow" }>;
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

export default function ArchitecturePage() {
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
            regex-based WAF. Here is the deployed topology, the manifests that
            build it, and the proof from the original drills.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              href="/"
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
                                  <span className="text-foreground/80 break-all">{gate.rule}</span>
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
                pod. During the drill it showed CPU and memory climbing on the
                gateway while the backend stayed protected.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center gap-2">
                <Boxes size={14} className="text-throttle" aria-hidden="true" />
                <h2 className="text-sm font-medium">Registry</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted text-pretty">
                AWS ECR holds the private <span className="font-mono">trafficcop-backend:v1</span> image
                that the EKS deployment pulls. The gateway uses the upstream{" "}
                <span className="font-mono">nginx:alpine</span> image.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center gap-2">
                <Container size={14} className="text-muted" aria-hidden="true" />
                <h2 className="text-sm font-medium">Order of evaluation</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted text-pretty">
                Nginx runs the WAF rewrite rule before <span className="font-mono">limit_req</span>{" "}
                in the preaccess phase, so a malicious SQLi request is always
                answered with 403 — even during a flood. The control-plane console
                mirrors that order.
              </p>
            </div>
          </aside>
        </div>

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

        <section aria-labelledby="manifests" className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="manifests" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
              Manifests in this repository
            </h2>
            <p className="text-xs text-faint">
              Read directly from the files that ship with the project.
            </p>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {MANIFESTS.map((file) => (
              <article
                key={file.name}
                className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface"
              >
                <header className="border-b border-border px-4 py-3">
                  <h3 className="font-mono text-xs font-medium text-foreground">{file.name}</h3>
                  <p className="mt-0.5 text-xs text-muted text-pretty">{file.note}</p>
                </header>
                <pre className="scroll-slim max-h-96 overflow-auto bg-well px-4 py-3 font-mono text-[11px] leading-relaxed text-muted">
                  {file.code || "File not available."}
                </pre>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="proof" className="mt-12">
          <h2 id="proof" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            Proof of concept — DDoS &amp; WAF drills
          </h2>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted text-pretty">
            The original k3s run behind these captures is what the live console
            reproduces. Each capture shows the request, the decision, and the gate.
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {POC_SHOTS.map((shot) => (
              <figure
                key={shot.title}
                className="overflow-hidden rounded-lg border border-border bg-surface"
              >
                <Image
                  src={shot.image}
                  alt={shot.caption}
                  sizes="(min-width: 640px) 50vw, 100vw"
                  className="h-auto w-full border-b border-border"
                />
                <figcaption className="px-4 py-3">
                  <h3 className="text-sm font-medium">{shot.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted text-pretty">
                    {shot.caption}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section aria-labelledby="cloud" className="mt-12">
          <h2 id="cloud" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            AWS deployment — EKS · ECR · ELB · CloudWatch
          </h2>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted text-pretty">
            The same manifests were deployed to a managed AWS EKS cluster with two
            t3.small worker nodes. The infrastructure was torn down with{" "}
            <span className="font-mono">eksctl delete cluster</span> after testing to keep cloud
            costs at zero.
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {CLOUD_SHOTS.map((shot) => (
              <figure
                key={shot.title}
                className="overflow-hidden rounded-lg border border-border bg-surface"
              >
                <Image
                  src={shot.image}
                  alt={shot.caption}
                  sizes="(min-width: 640px) 50vw, 100vw"
                  className="h-auto w-full border-b border-border"
                />
                <figcaption className="px-4 py-3">
                  <h3 className="text-sm font-medium">{shot.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted text-pretty">
                    {shot.caption}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section aria-labelledby="diagram" className="mt-12">
          <h2 id="diagram" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            Original architecture diagram
          </h2>
          <figure className="mt-3 overflow-hidden rounded-lg border border-border bg-surface">
            <Image
              src={architectureDiagram}
              alt="Architecture diagram: attacker and normal user send traffic to an AWS Elastic Load Balancer, which routes into an EKS cluster running the Nginx API gateway. The gateway checks rate in a token bucket, inspects payloads with a WAF SQLi blocker, and forwards safe traffic to the FastAPI backend and its database. Amazon CloudWatch receives metrics and logs."
              sizes="(min-width: 1024px) 1024px, 100vw"
              className="h-auto w-full"
            />
            <figcaption className="border-t border-border px-4 py-3 text-xs leading-relaxed text-muted">
              From the project README — attacker and normal traffic share the ELB
              entrypoint; only the gateway decides which requests reach FastAPI.
            </figcaption>
          </figure>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
