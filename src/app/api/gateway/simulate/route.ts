import { NextResponse } from "next/server";
import { getEngine, getState, processRequest } from "@/lib/gateway/engine";
import { parseRequestBatch } from "@/lib/gateway/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = parseRequestBatch(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const engine = getEngine();
  const results = parsed.value.map((input) => processRequest(engine, input));

  return NextResponse.json(
    { results, state: getState(engine) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
