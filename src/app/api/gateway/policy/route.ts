import { NextResponse } from "next/server";
import { getEngine, updatePolicy } from "@/lib/gateway/engine";
import { parsePolicy } from "@/lib/gateway/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = parsePolicy(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const state = updatePolicy(getEngine(), parsed.value);
  return NextResponse.json(
    { state },
    { headers: { "Cache-Control": "no-store" } },
  );
}
