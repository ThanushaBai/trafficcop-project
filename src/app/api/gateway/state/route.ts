import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getEngine, getState } from "@/lib/gateway/engine";

export const runtime = "nodejs";

export async function GET() {
  await connection();
  return NextResponse.json(
    { state: getState(getEngine()) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
