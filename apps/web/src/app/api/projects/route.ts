import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { getConfig } from "@/lib/config";
import { createProject, listProjectsForUser } from "@/lib/projects";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.MINERVA_BASE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  return host ? `${proto}://${host}` : getConfig().baseUrl;
}

export async function GET(req: Request) {
  const user = await resolveSessionUserFromRequest(req);
  const items = await listProjectsForUser(user, resolveBaseUrl(req));
  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  }
  try {
    const body = await req.json();
    const project = await createProject(body, user, resolveBaseUrl(req));
    return NextResponse.json(project, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Dados inválidos", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao criar projeto." },
      { status: 400 }
    );
  }
}
