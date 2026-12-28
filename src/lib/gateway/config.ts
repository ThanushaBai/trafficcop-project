import type { Policy } from "./types";

export const DEFAULT_POLICY: Policy = {
  ratePerSecond: 3,
  burst: 5,
  wafEnabled: true,
};

export const POLICY_LIMITS = {
  rateMin: 1,
  rateMax: 60,
  burstMin: 0,
  burstMax: 50,
  maxRequestsPerCall: 100,
  maxLogEntries: 250,
} as const;

/** Mirrors the rule configured in the gateway ConfigMap (gateway.yaml). */
export const WAF_REGEX = /(\%27)|(')|(--)|(\%23)|(#)/i;

export const WAF_PATTERN_LABELS: Record<string, string> = {
  "%27": "URL-encoded single quote (%27)",
  "'": "single quote (')",
  "--": "SQL comment sequence (--)",
  "%23": "URL-encoded comment marker (%23)",
  "#": "comment marker (#)",
};

export const QUERY_PRESETS = [
  { label: "clean", value: "id=42" },
  { label: "SQLi (quoted)", value: "id=1' OR '1'='1" },
  { label: "SQLi (encoded)", value: "id=1%27%20OR%201%3D1" },
  { label: "SQL comment", value: "id=1'--" },
  { label: "Hash marker", value: "sort=price%23desc" },
] as const;

export function renderNginxDirectives(policy: Policy): string {
  const lines: string[] = [
    `limit_req_zone $binary_remote_addr zone=mylimit:10m rate=${policy.ratePerSecond}r/s;`,
    "",
    "location / {",
    `    limit_req zone=mylimit burst=${policy.burst} nodelay;`,
    "    limit_req_status 429;",
    "",
  ];

  if (policy.wafEnabled) {
    lines.push(
      "    # WAF: block SQL injection payloads in the query string",
      `    if ($args ~* "(\\%27)|(\\')|(\\-\\-)|(\\%23)|(#)") {`,
      "        return 403;",
      "    }",
    );
  } else {
    lines.push("    # WAF rule disabled from the control plane");
  }

  lines.push(
    "",
    "    proxy_pass http://trafficcop-backend-svc;",
    "    proxy_set_header Host $host;",
    "    proxy_set_header X-Real-IP $remote_addr;",
    "}",
  );

  return lines.join("\n");
}
