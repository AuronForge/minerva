import { Code2, FileText, FolderKanban } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { OtpGate } from "@/components/OtpGate";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { getProjectDetailForUser } from "@/lib/projects";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const res = await getProjectDetailForUser(slug, null);
  if (!res) return { title: "Projeto — Minerva" };
  return {
    title: `${res.detail.name} — AuronForge · Minerva`,
    description: res.detail.description || "Coleção de entregas publicada no Minerva.",
    robots: { index: false, follow: false },
  };
}

export default async function ProjectPortalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cookieStore = await cookies();
  const user = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  const res = await getProjectDetailForUser(slug, user);
  if (!res) notFound();

  const { detail, role } = res;

  if (!role && detail.artifacts.length === 0) {
    return (
      <OtpGate
        title={detail.name}
        subtitle="Esta coleção contém entregas restritas. Informe seu e-mail autorizado para receber o código de 6 dígitos."
        currentUser={user}
        showAdminKeyOption
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <Navbar user={user} />
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <div
          className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 minerva-blueprint-subtle"
          style={detail.brandColor ? { borderTopWidth: "4px", borderTopColor: detail.brandColor } : undefined}
        >
          <div className="flex flex-wrap items-center gap-3">
            {detail.clientLogoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={detail.clientLogoUrl}
                alt={detail.clientName || detail.name}
                className="h-9 w-9 rounded-lg border border-[var(--border)] bg-white object-contain p-1"
              />
            )}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
              <FolderKanban className="h-3.5 w-3.5" />
              {detail.clientName ? `Minerva × ${detail.clientName}` : "Projeto / Coleção"}
            </div>
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-[-0.04em] text-[var(--fg)]">{detail.name}</h1>
          {detail.subdomainUrl && (
            <p className="mt-1 font-mono text-xs text-[var(--accent)]">{detail.subdomainUrl}</p>
          )}
          {detail.description && (
            <p className="mt-2 max-w-2xl text-sm sm:text-base text-[var(--fg-muted)]">
              {detail.description}
            </p>
          )}
        </div>

        {detail.artifacts.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-[var(--border-strong)] p-12 text-center text-sm text-[var(--fg-muted)]">
            Nenhuma entrega publicada neste projeto ainda.
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {detail.artifacts.map((art) => (
              <Link
                key={art.id}
                href={`/artifacts/${art.slug}`}
                className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[var(--accent)] transition-all"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                    {art.type === "html" ? (
                      <Code2 className="h-3.5 w-3.5" />
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
                    {art.type === "html" ? "HTML / Interativo" : "Markdown / Doc"}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--fg-subtle)]">
                    v{art.publishedVersion || art.latestVersion}
                    {!art.publishedVersion ? " (Rascunho)" : ""}
                  </span>
                </div>
                <h2 className="mt-3 text-xl font-bold tracking-[-0.03em] text-[var(--fg)] group-hover:text-[var(--accent)]">
                  {art.title}
                </h2>
                {art.description && (
                  <p className="mt-1.5 text-xs text-[var(--fg-muted)] line-clamp-2">
                    {art.description}
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
