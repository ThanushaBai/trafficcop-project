import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GatewayConsole } from "@/components/console/gateway-console";

export default function ConsolePage() {
  return (
    <>
      <SiteHeader active="console" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pt-7 lg:px-8">
        <div className="mb-5 flex flex-col gap-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-faint">
            Edge security · live simulation
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-[28px]">
            API gateway control plane
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted text-pretty">
            Send clean traffic, flood the gateway, or fire SQL injection payloads at
            the same Nginx policy that guards the FastAPI backend — a token bucket
            and a regex WAF, tuned from the policy panel below.
          </p>
        </div>
        <GatewayConsole />
      </main>
      <SiteFooter />
    </>
  );
}
