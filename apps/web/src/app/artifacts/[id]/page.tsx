import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtifactViewerClient } from "@/components/ArtifactViewerClient";
import { MinervaLogo } from "@/components/Navbar";
import { OtpGate } from "@/components/OtpGate";
import {
  canPublishVersion,
  getArtifactDetailForUser,
  getArtifactFileBuffer,
  getArtifactRecord,
  recordArtifactView,
} from "@/lib/artifacts";
import {
  createRawAccessToken,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";
import { getConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const record = await getArtifactRecord(id);
  if (!record) return { title: "Artefato não encontrado — Minerva" };

  const baseUrl = getConfig().baseUrl;
  const isRestricted = record.accessMode === "restricted";
  const safeTitle = isRestricted ? "Artefato Restrito — AuronForge · Minerva" : `${record.title} — Minerva`;
  const safeDescription = isRestricted
    ? "Acesse com seu e-mail autorizado via código de 6 dígitos."
    : record.description || `Artefato ${record.type.toUpperCase()} publicado no Minerva (AuronForge).`;
  const ogImage = `${baseUrl}/api/og?id=${encodeURIComponent(record.id)}`;

  return {
    title: safeTitle,
    description: safeDescription,
    robots:
      record.accessMode === "public"
        ? { index: true, follow: true }
        : { index: false, follow: false },
    openGraph: {
      title: safeTitle,
      description: safeDescription,
      type: "article",
      url: `${baseUrl}/artifacts/${record.id}`,
      siteName: "AuronForge · Minerva",
      images: [{ url: ogImage, width: 1200, height: 630, alt: safeTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: safeTitle,
      description: safeDescription,
      images: [ogImage],
    },
  };
}

export default async function ArtifactPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const { id } = await params;
  const { v } = await searchParams;

  const record = await getArtifactRecord(id);
  if (!record) {
    notFound();
  }

  const cookieStore = await cookies();
  const user = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  const access = await getArtifactDetailForUser(record.id, user);
  if (!access) {
    return (
      <OtpGate
        title={record.accessMode === "restricted" ? "Acesso Restrito" : record.title}
        subtitle="Este artefato é restrito a e-mails autorizados. Informe seu e-mail para receber o código de 6 dígitos."
        currentUser={user}
        showAdminKeyOption
      />
    );
  }

  const { detail, role } = access;

  if (detail.versions.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg)] px-4 text-center">
        <MinervaLogo size={42} />
        <h1 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-[var(--fg)]">{detail.title}</h1>
        <p className="mt-2 max-w-md text-sm text-[var(--fg-muted)]">
          Este artefato ainda está em <strong>Rascunho</strong> e aguardando curadoria/aprovação antes de ficar visível.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--fg)] hover:border-[var(--accent)]"
        >
          Voltar para a biblioteca
        </Link>
      </div>
    );
  }

  // Pick requested version if visible, else publishedVersion for viewers or latestVersion for editors/owners
  const defaultVer =
    role === "viewer"
      ? detail.publishedVersion || detail.versions[0].version
      : detail.latestVersion;
  const activeVersion =
    (v ? detail.versions.find((ver) => ver.version === v) : null) ??
    detail.versions.find((ver) => ver.version === defaultVer) ??
    detail.versions[0];

  await recordArtifactView(record.id);

  const rawToken = createRawAccessToken(record.id, activeVersion.version);
  const rawEntryUrl = `/api/raw/${encodeURIComponent(record.id)}/t/${encodeURIComponent(rawToken)}/${activeVersion.entryFile}`;
  const canPub = canPublishVersion(record, activeVersion, user, role);

  if (detail.type === "html") {
    return (
      <ArtifactViewerClient
        artifact={detail}
        versions={detail.versions}
        activeVersion={activeVersion}
        user={user}
        role={role}
        canPublish={canPub}
        iframeSrc={rawEntryUrl}
        rawDownloadUrl={`${rawEntryUrl}?raw=1`}
      />
    );
  }

  const file = await getArtifactFileBuffer(record.id, activeVersion.version, activeVersion.entryFile);
  const textContent = file ? file.buffer.toString("utf-8") : "";

  return (
    <ArtifactViewerClient
      artifact={detail}
      versions={detail.versions}
      activeVersion={activeVersion}
      user={user}
      role={role}
      canPublish={canPub}
      markdownContent={detail.type === "markdown" ? textContent || "# Conteúdo indisponível" : undefined}
      textContent={textContent}
      rawDownloadUrl={rawEntryUrl}
    />
  );
}
