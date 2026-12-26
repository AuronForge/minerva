import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = await getDb();
  return NextResponse.json({
    ok: true,
    service: "minerva",
    database: db.dialect,
    timestamp: new Date().toISOString(),
  });
}
