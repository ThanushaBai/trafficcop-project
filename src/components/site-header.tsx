import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const REPO_URL = "https://github.com/ThanushaBai/trafficcop-project";

const NAV = [
  { href: "/console", label: "Console", key: "console" },
  { href: "/architecture", label: "Architecture", key: "architecture" },
] as const;

export function SiteHeader({
  active,
}: {
  active: "home" | "console" | "architecture";
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-baseline gap-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <span className="text-[18px] font-bold leading-none tracking-[-0.02em] sm:text-[19px]">
            Trafficoop
          </span>
          <span aria-hidden="true" className="inline-block size-[7px] bg-accent" />
          <span className="sr-only">— API gateway control plane</span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-0.5 sm:gap-2">
          {NAV.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active === item.key ? "page" : undefined}
              className={cn(
                "rounded-md px-2 py-1.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:px-3 sm:text-sm",
                active === item.key
                  ? "font-medium text-foreground"
                  : "text-muted hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="ml-0.5 inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-2.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:ml-1 sm:h-9 sm:px-3.5 sm:text-sm"
          >
            GitHub
            <ArrowUpRight size={14} aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
