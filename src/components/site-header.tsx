import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

export const REPO_URL = "https://github.com/ThanushaBai/trafficcop-project";

function LogoMark() {
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 items-center justify-center rounded-md border border-border-strong bg-surface-2"
    >
      <span className="flex flex-col gap-[3px]">
        <span className="h-1.5 w-1.5 rounded-full bg-block" />
        <span className="h-1.5 w-1.5 rounded-full bg-throttle" />
        <span className="h-1.5 w-1.5 rounded-full bg-allow" />
      </span>
    </span>
  );
}

const NAV = [
  { href: "/", label: "Console", key: "console" },
  { href: "/architecture", label: "Architecture", key: "architecture" },
] as const;

export function SiteHeader({ active }: { active: "console" | "architecture" }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-throttle/50"
        >
          <LogoMark />
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-semibold tracking-tight">
              TrafficCop
            </span>
            <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-faint">
              control plane
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-1.5">
          {NAV.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active === item.key ? "page" : undefined}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-throttle/50",
                active === item.key
                  ? "bg-surface-2 text-foreground"
                  : "text-muted hover:bg-surface-2/60 hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="ml-1 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-muted transition-colors hover:bg-surface-2/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-throttle/50"
          >
            GitHub
            <ExternalLink size={13} aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
