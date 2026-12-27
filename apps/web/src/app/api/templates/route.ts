import { NextResponse } from "next/server";
import { listArtifactTemplates } from "@minerva/shared";

export async function GET() {
  const items = listArtifactTemplates();
  return NextResponse.json({ items, total: items.length });
}
