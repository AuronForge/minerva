import { NextResponse } from "next/server";
import { getEnabledOAuthProviders } from "@/lib/oauth";

export async function GET() {
  return NextResponse.json(getEnabledOAuthProviders());
}
