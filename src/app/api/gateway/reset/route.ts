import { NextResponse } from "next/server";
import { getEngine, resetEngine } from "@/lib/gateway/engine";

export async function POST() {
  const state = resetEngine(getEngine());
  return NextResponse.json(
    { state },
    { headers: { "Cache-Control": "no-store" } },
  );
}
