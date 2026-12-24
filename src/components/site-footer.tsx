import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-1.5 px-4 py-5 text-xs text-faint sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>
          TrafficCop — Nginx gateway · FastAPI backend · Kubernetes (K3s / AWS
          EKS). The console runs the same policy engine as the deployed gateway.
        </p>
        <Link
          href="/architecture"
          className="text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          Architecture &amp; deployment
        </Link>
      </div>
    </footer>
  );
}
