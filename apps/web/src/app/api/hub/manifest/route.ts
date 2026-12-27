import { NextResponse } from "next/server";
import { buildHubManifest } from "@/lib/hub";

export async function GET(req: Request) {
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const baseUrl = host ? `${proto}://${host}` : undefined;
  return NextResponse.json(buildHubManifest(baseUrl), {
    headers: {
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
