import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { resolveSubdomainPath, stripPort } from "@/lib/domains";

/**
 * GET /api/domains/resolve?host=acme.minerva.auronforge.com&path=/
 * Resolves a custom project domain or wildcard subdomain into its canonical Minerva route (US-28).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawHost = url.searchParams.get("host") || req.headers.get("host");
  const pathname = url.searchParams.get("path") || "/";
  if (!rawHost) {
    return NextResponse.json({ kind: "none" });
  }

  const host = stripPort(rawHost);
  const db = await getDb();
  const projectByDomain = await db.getProjectByCustomDomain(host);
  if (projectByDomain) {
    const cleanPath = pathname.replace(/^\/+|\/+$/g, "");
    return NextResponse.json({
      kind: cleanPath ? "artifact" : "project",
      source: "custom_domain",
      projectSlug: projectByDomain.slug,
      rewritePath: cleanPath ? `/artifacts/${cleanPath}` : `/projects/${projectByDomain.slug}`,
    });
  }

  const cfg = getConfig();
  const sub = resolveSubdomainPath(host, pathname, cfg.baseDomain);
  return NextResponse.json({
    ...sub,
    source: sub.kind === "none" ? "none" : "base_domain",
    baseDomain: cfg.baseDomain,
  });
}
