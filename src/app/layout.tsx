import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "TrafficCop — API Gateway Control Plane",
    template: "%s — TrafficCop",
  },
  description:
    "Live control plane for TrafficCop: fire normal traffic, DDoS floods, and SQL injection payloads at a real Nginx-style rate limiter and WAF policy engine, inspect every gate decision, and watch gateway logs stream in real time.",
  keywords: [
    "TrafficCop",
    "API gateway",
    "DDoS mitigation",
    "rate limiting",
    "WAF",
    "SQL injection",
    "Nginx",
    "Kubernetes",
    "FastAPI",
  ],
};

export const viewport: Viewport = {
  themeColor: "#080c11",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexMono.variable} bg-background`}
    >
      <body className="flex min-h-dvh flex-col bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
