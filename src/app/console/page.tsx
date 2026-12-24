import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { GatewayConsole } from "@/components/console/gateway-console";

export const metadata: Metadata = {
  title: "Live console",
  description:
    "Fire normal requests, DDoS floods, and SQL injection payloads at the live Trafficoop policy engine, tune the token bucket and WAF rule, and watch every gate decision stream into the gateway log.",
};

export default function ConsolePage() {
  return (
    <>
      <SiteHeader active="console" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-12 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-4 sm:pb-5">
          <div className="min-w-0">
            <p className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-muted">
              <span aria-hidden="true" className="inline-block size-[7px] bg-accent" />
              Live simulation
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
              Gateway console
            </h1>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-muted text-pretty sm:text-sm">
            Fire traffic at the policy engine, tune the bucket and WAF, and watch
            every gate decide in real time.
          </p>
        </div>
        <GatewayConsole />
      </main>
      <SiteFooter />
    </>
  );
}
