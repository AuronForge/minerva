import { permanentRedirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function LegacyArtifactRedirectPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const { slug } = await params;
  const { v } = await searchParams;
  const qs = v ? `?v=${encodeURIComponent(v)}` : "";
  permanentRedirect(`/artifacts/${encodeURIComponent(slug)}${qs}`);
}
