import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>
          Trafficoop — Nginx gateway · FastAPI backend · Kubernetes (K3s / AWS
          EKS). The console runs the same policy engine as the deployed gateway.
        </p>
        <nav aria-label="Footer" className="flex shrink-0 items-center gap-4">
          <Link
            href="/console"
            className="text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            Console
          </Link>
          <Link
            href="/architecture"
            className="text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            Architecture
          </Link>
        </nav>
      </div>
    </footer>
  );
}
