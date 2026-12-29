import crypto from "node:crypto";
import {
  recordAnalyticsEventSchema,
  type AnalyticsDeviceType,
  type ArtifactAnalyticsSummary,
  type AuthorizedRecipientStatus,
  type DailyViewPoint,
  type ReaderEngagementStat,
  type RecordAnalyticsEventInput,
  type SectionEngagementStat,
  type SessionUser,
} from "@minerva/shared";
import { getArtifactRecord, resolveArtifactRole } from "./artifacts";
import { matchesEmailOrDomain } from "./auth";
import { getDb } from "./db";

export async function trackArtifactAnalyticsEvent(
  slug: string,
  rawInput: RecordAnalyticsEventInput,
  user: SessionUser | null
): Promise<{ recorded: boolean }> {
  const db = await getDb();
  const artifact = await getArtifactRecord(slug);
  if (!artifact) {
    throw new Error("Artefato não encontrado.");
  }

  const role = await resolveArtifactRole(artifact, user);
  if (!role) {
    throw new Error("Sem permissão para registrar leitura neste artefato.");
  }

  const input = recordAnalyticsEventSchema.parse(rawInput);
  const version = input.version || artifact.publishedVersion || artifact.latestVersion;

  await db.recordAnalyticsEvent({
    id: crypto.randomUUID(),
    artifactId: artifact.id,
    version,
    eventType: input.eventType,
    sectionId: input.sectionId ?? null,
    sectionTitle: input.sectionTitle ?? null,
    viewerEmail: user ? user.email.toLowerCase() : null,
    viewerFingerprint: input.fingerprint || (user ? user.email.toLowerCase() : null),
    durationMs: input.durationMs ?? 0,
    deviceType: input.deviceType ?? "desktop",
    createdAt: new Date().toISOString(),
  });

  return { recorded: true };
}

export async function getArtifactAnalyticsSummary(
  slug: string,
  actor: SessionUser | null,
  windowDays = 30
): Promise<ArtifactAnalyticsSummary> {
  const db = await getDb();
  const artifact = await getArtifactRecord(slug);
  if (!artifact) {
    throw new Error("Artefato não encontrado.");
  }

  const role = await resolveArtifactRole(artifact, actor);
  if (role !== "owner" && role !== "editor") {
    throw new Error("Apenas o dono ou editores podem visualizar o analytics deste artefato.");
  }

  const clampedDays = Math.min(365, Math.max(1, Math.floor(windowDays || 30)));
  const sinceDate = new Date(Date.now() - clampedDays * 24 * 60 * 60 * 1000);
  const events = await db.listAnalyticsEvents(artifact.id, sinceDate.toISOString());

  const targetVersionStr = artifact.publishedVersion || artifact.latestVersion;
  const latestVersionObj = await db.getVersion(artifact.id, targetVersionStr);
  const knownSections = latestVersionObj?.sections || [];

  const viewEvents = events.filter((e) => e.eventType === "view");
  const sectionEvents = events.filter((e) => e.eventType === "section_view" && e.sectionId);
  const presentationStarts = events.filter((e) => e.eventType === "presentation_start").length;
  const pdfExports = events.filter((e) => e.eventType === "pdf_export").length;

  const uniqueKeys = new Set<string>();
  const identifiedEmails = new Set<string>();
  const devices: Record<AnalyticsDeviceType, number> = { desktop: 0, tablet: 0, mobile: 0 };

  let durationSumMs = 0;
  let durationCount = 0;

  for (const ev of events) {
    const key = ev.viewerEmail || ev.viewerFingerprint || ev.id;
    uniqueKeys.add(key);
    if (ev.viewerEmail) identifiedEmails.add(ev.viewerEmail.toLowerCase());
    if (ev.eventType === "view") {
      devices[ev.deviceType] = (devices[ev.deviceType] || 0) + 1;
    }
    if (ev.durationMs > 0) {
      durationSumMs += ev.durationMs;
      durationCount += 1;
    }
  }

  // Section engagement aggregation
  const sectionMap = new Map<
    string,
    { title: string; views: number; readers: Set<string>; dwellMs: number; dwellSamples: number }
  >();
  for (const s of knownSections) {
    sectionMap.set(s.id, {
      title: s.title,
      views: 0,
      readers: new Set<string>(),
      dwellMs: 0,
      dwellSamples: 0,
    });
  }
  for (const ev of sectionEvents) {
    const sid = ev.sectionId!;
    let bucket = sectionMap.get(sid);
    if (!bucket) {
      bucket = {
        title: ev.sectionTitle || sid,
        views: 0,
        readers: new Set<string>(),
        dwellMs: 0,
        dwellSamples: 0,
      };
      sectionMap.set(sid, bucket);
    }
    bucket.views += 1;
    bucket.readers.add(ev.viewerEmail || ev.viewerFingerprint || ev.id);
    if (ev.durationMs > 0) {
      bucket.dwellMs += ev.durationMs;
      bucket.dwellSamples += 1;
    }
  }

  const sections: SectionEngagementStat[] = Array.from(sectionMap.entries())
    .map(([sectionId, info]) => ({
      sectionId,
      sectionTitle: info.title,
      views: info.views,
      uniqueReaders: info.readers.size,
      avgDwellSeconds:
        info.dwellSamples > 0 ? Math.round(info.dwellMs / info.dwellSamples / 1000) : 0,
    }))
    .sort((a, b) => b.views - a.views);

  // Per identified reader breakdown
  const readerMap = new Map<
    string,
    {
      views: number;
      lastViewedAt: string;
      lastVersion: string;
      sections: Set<string>;
      deviceType: AnalyticsDeviceType;
    }
  >();

  for (const ev of events) {
    if (!ev.viewerEmail) continue;
    const email = ev.viewerEmail.toLowerCase();
    let entry = readerMap.get(email);
    if (!entry) {
      entry = {
        views: 0,
        lastViewedAt: ev.createdAt,
        lastVersion: ev.version,
        sections: new Set<string>(),
        deviceType: ev.deviceType,
      };
      readerMap.set(email, entry);
    }
    if (ev.eventType === "view") {
      entry.views += 1;
    }
    if (ev.sectionId) {
      entry.sections.add(ev.sectionId);
    }
    if (ev.createdAt > entry.lastViewedAt) {
      entry.lastViewedAt = ev.createdAt;
      entry.lastVersion = ev.version;
      entry.deviceType = ev.deviceType;
    }
  }

  const readers: ReaderEngagementStat[] = Array.from(readerMap.entries())
    .map(([email, info]) => ({
      email,
      views: Math.max(1, info.views),
      lastViewedAt: info.lastViewedAt,
      lastVersion: info.lastVersion,
      sectionsViewed: info.sections.size,
      deviceType: info.deviceType,
      readLatestVersion: info.lastVersion === targetVersionStr,
    }))
    .sort((a, b) => b.lastViewedAt.localeCompare(a.lastViewedAt));

  // Authorized recipients checklist (direct + inherited project permissions)
  const directPerms = await db.listArtifactPermissions(artifact.id);
  const projectPerms = artifact.projectId ? await db.listProjectPermissions(artifact.projectId) : [];

  const recipientDedup = new Map<string, AuthorizedRecipientStatus>();
  const allPerms = [
    ...directPerms.map((p) => ({ ...p, source: "artifact" as const })),
    ...projectPerms.map((p) => ({ ...p, source: "project" as const })),
  ];

  for (const perm of allPerms) {
    const key = perm.emailOrDomain.toLowerCase();
    if (recipientDedup.has(key)) continue;
    const matchingReaders = readers.filter((r) => matchesEmailOrDomain(r.email, key));
    const totalRecipientViews = matchingReaders.reduce((sum, r) => sum + r.views, 0);
    const latestRead = matchingReaders[0]?.lastViewedAt ?? null;
    recipientDedup.set(key, {
      emailOrDomain: key,
      role: perm.role,
      source: perm.source,
      hasRead: matchingReaders.length > 0,
      lastViewedAt: latestRead,
      views: totalRecipientViews,
    });
  }

  // Last 14 days daily view trend
  const dailyCounts = new Map<string, number>();
  const today = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
    dailyCounts.set(d.toISOString().slice(0, 10), 0);
  }
  for (const ev of viewEvents) {
    const day = ev.createdAt.slice(0, 10);
    if (dailyCounts.has(day)) {
      dailyCounts.set(day, (dailyCounts.get(day) || 0) + 1);
    }
  }
  const dailyViews: DailyViewPoint[] = Array.from(dailyCounts.entries()).map(([date, views]) => ({
    date,
    views,
  }));

  return {
    slug: artifact.slug,
    title: artifact.title,
    latestVersion: artifact.latestVersion,
    publishedVersion: artifact.publishedVersion,
    windowDays: clampedDays,
    totals: {
      views: viewEvents.length,
      uniqueReaders: uniqueKeys.size,
      identifiedReaders: identifiedEmails.size,
      presentationStarts,
      pdfExports,
      avgDurationSeconds: durationCount > 0 ? Math.round(durationSumMs / durationCount / 1000) : 0,
    },
    devices,
    sections,
    readers,
    recipients: Array.from(recipientDedup.values()),
    dailyViews,
  };
}
