import { NextResponse } from "next/server";
import type { HubIdentityResponse } from "@minerva/shared";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { getConfig } from "@/lib/config";

export async function GET(req: Request) {
  const user = await resolveSessionUserFromRequest(req);
  const cfg = getConfig();
  const payload: HubIdentityResponse = {
    authenticated: Boolean(user),
    hub: "AuronForge",
    module: "minerva",
    user,
    cookieDomain: cfg.cookieDomain,
  };
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
