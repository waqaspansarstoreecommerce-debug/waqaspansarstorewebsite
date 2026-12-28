import { NextResponse } from "next/server";

// Seeding finished; endpoint disabled.
export async function POST() {
  return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
}
