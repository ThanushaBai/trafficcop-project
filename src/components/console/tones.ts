import type { Decision } from "@/lib/gateway/types";

export type Tone = "allow" | "throttle" | "block" | "neutral";

export const TONE_BADGE: Record<Tone, string> = {
  allow: "border-allow/40 bg-allow/10 text-allow",
  throttle: "border-throttle/40 bg-throttle/10 text-throttle",
  block: "border-block/40 bg-block/10 text-block",
  neutral: "border-border-strong bg-surface-2 text-muted",
};

export const TONE_DOT: Record<Tone, string> = {
  allow: "bg-allow",
  throttle: "bg-throttle",
  block: "bg-block",
  neutral: "bg-faint",
};

export const TONE_TEXT: Record<Tone, string> = {
  allow: "text-allow",
  throttle: "text-throttle",
  block: "text-block",
  neutral: "text-muted",
};

export function decisionTone(decision: Decision | "system"): Tone {
  if (decision === "allowed") return "allow";
  if (decision === "rate_limited") return "throttle";
  if (decision === "waf_blocked") return "block";
  return "neutral";
}
