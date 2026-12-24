import type { Metadata, Viewport } from "next";
import { Inter_Tight, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Trafficoop — API Gateway Control Plane",
    template: "%s — Trafficoop",
  },
  description:
    "Live control plane for Trafficoop: fire normal traffic, DDoS floods, and SQL injection payloads at a real Nginx-style rate limiter and WAF policy engine, inspect every gate decision, and watch gateway logs stream in real time.",
  keywords: [
    "Trafficoop",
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
  themeColor: "#f1f0ec",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${interTight.variable} ${jetbrainsMono.variable} scroll-smooth bg-background`}
    >
      <body className="flex min-h-dvh flex-col bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
