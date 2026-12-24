import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GatewayConsole } from "@/components/console/gateway-console";

export default function ConsolePage() {
  return (
    <>
      <SiteHeader active="console" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8">
        <section className="flex flex-col gap-5 pb-9 sm:pb-12">
          <p className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-muted">
            <span aria-hidden="true" className="inline-block size-[7px] bg-accent" />
            Edge security · live simulation
          </p>
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.04] tracking-[-0.035em] text-balance sm:text-5xl lg:text-6xl">
            The whole gateway, on one policy engine.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted text-pretty sm:text-lg">
            Trafficoop runs every request through one Nginx-style policy — a token
            bucket and a regex WAF — so floods and SQL injection payloads stop at
            the edge before they ever reach the FastAPI backend. Fire traffic at
            the live engine, tune the policy, and watch every gate decide.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              href="#request-composer"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Send a request
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link
              href="/architecture"
              className="inline-flex h-10 items-center justify-center rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              See how the chain works
            </Link>
          </div>
        </section>
        <GatewayConsole />
      </main>
      <SiteFooter />
    </>
  );
}
