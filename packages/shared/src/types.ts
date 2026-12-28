export type ArtifactType = "html" | "markdown" | "mermaid" | "data";

export type QualitySeverity = "pass" | "warn" | "error";

export interface QualityCheck {
  id: string;
  label: string;
  severity: QualitySeverity;
  detail: string;
}

export interface QualityReport {
  score: number;
  status: QualitySeverity;
  checks: QualityCheck[];
}

export interface VersionDiffFile {
  path: string;
  change: "added" | "removed" | "modified" | "unchanged";
  oldBytes: number;
  newBytes: number;
  isBinary: boolean;
  hunks?: Array<{
    type: "context" | "add" | "remove";
    line: string;
    oldLine?: number;
    newLine?: number;
  }>;
  truncated?: boolean;
}

export interface VersionDiffResult {
  slug: string;
  fromVersion: string;
  toVersion: string;
  summary: {
    addedFiles: number;
    removedFiles: number;
    modifiedFiles: number;
    unchangedFiles: number;
    addedSections: string[];
    removedSections: string[];
  };
  files: VersionDiffFile[];
}

export type ArtifactAccessMode = "public" | "unlisted" | "restricted";

export type VersionStatus = "draft" | "published";

export type AccessRole = "owner" | "editor" | "viewer";

export type PermissionRole = "viewer" | "editor";

export type SemVerBump = "patch" | "minor" | "major";

export interface ArtifactSection {
  id: string;
  title: string;
  level: number;
}

export interface ArtifactFileInput {
  path: string;
  content: string;
  encoding?: "utf-8" | "base64";
  mimeType?: string;
}

export interface StoredArtifactFile {
  path: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string | null;
  isAdmin: boolean;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  isAdmin: boolean;
}

export interface PermissionEntry {
  id: string;
  emailOrDomain: string;
  role: PermissionRole;
  createdAt: string;
}

export type CommentStatus = "open" | "resolved";

export interface ArtifactComment {
  id: string;
  artifactId: string;
  version: string;
  sectionId: string | null;
  sectionTitle: string | null;
  authorEmail: string | null;
  authorName: string;
  body: string;
  status: CommentStatus;
  resolvedByEmail: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  clientName: string | null;
  clientLogoUrl: string | null;
  brandColor: string | null;
  customDomain: string | null;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary extends ProjectRecord {
  artifactCount: number;
  url: string;
  subdomainUrl?: string | null;
}

export interface ProjectDetail extends ProjectSummary {
  permissions: PermissionEntry[];
  artifacts: PublicArtifactSummary[];
}

export interface ArtifactVersion {
  id: string;
  artifactId: string;
  version: string;
  status: VersionStatus;
  entryFile: string;
  changelog: string | null;
  sections: ArtifactSection[];
  quality?: QualityReport | null;
  totalBytes: number;
  fileCount: number;
  files: StoredArtifactFile[];
  createdByEmail: string;
  publishedByEmail: string | null;
  publishedAt: string | null;
  createdAt: string;
}

export interface ArtifactRecord {
  id: string;
  projectId: string | null;
  ownerEmail: string;
  slug: string;
  title: string;
  description: string | null;
  type: ArtifactType;
  accessMode: ArtifactAccessMode;
  labels: string[];
  publishedVersion: string | null;
  latestVersion: string;
  allowMcpRead: boolean;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicArtifactSummary {
  id: string;
  projectId: string | null;
  projectSlug?: string | null;
  projectName?: string | null;
  projectClientName?: string | null;
  projectClientLogoUrl?: string | null;
  projectBrandColor?: string | null;
  projectCustomDomain?: string | null;
  ownerEmail: string;
  slug: string;
  title: string;
  description: string | null;
  type: ArtifactType;
  accessMode: ArtifactAccessMode;
  labels: string[];
  publishedVersion: string | null;
  latestVersion: string;
  hasDraftPending: boolean;
  allowMcpRead: boolean;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  url: string;
  subdomainUrl?: string | null;
  myRole?: AccessRole | null;
}

export interface ArtifactDetail extends PublicArtifactSummary {
  versions: ArtifactVersion[];
  permissions?: PermissionEntry[];
  inheritedPermissions?: PermissionEntry[];
}

export interface PublishArtifactResult {
  artifact: PublicArtifactSummary;
  version: ArtifactVersion;
  url: string;
  versionUrl: string;
  dashboardUrl: string;
  isNewVersion: boolean;
}

// --- V2: Analytics de leitura e engajamento por seção (US-26) ---
export type AnalyticsEventType = "view" | "section_view" | "presentation_start" | "pdf_export";
export type AnalyticsDeviceType = "desktop" | "tablet" | "mobile";

export interface ArtifactAnalyticsEvent {
  id: string;
  artifactId: string;
  version: string;
  eventType: AnalyticsEventType;
  sectionId: string | null;
  sectionTitle: string | null;
  viewerEmail: string | null;
  viewerFingerprint: string | null;
  durationMs: number;
  deviceType: AnalyticsDeviceType;
  createdAt: string;
}

export interface SectionEngagementStat {
  sectionId: string;
  sectionTitle: string;
  views: number;
  uniqueReaders: number;
  avgDwellSeconds: number;
}

export interface ReaderEngagementStat {
  email: string;
  views: number;
  lastViewedAt: string;
  lastVersion: string;
  sectionsViewed: number;
  deviceType: AnalyticsDeviceType;
  readLatestVersion: boolean;
}

export interface AuthorizedRecipientStatus {
  emailOrDomain: string;
  role: PermissionRole;
  source: "artifact" | "project";
  hasRead: boolean;
  lastViewedAt: string | null;
  views: number;
}

export interface DailyViewPoint {
  date: string;
  views: number;
}

export interface ArtifactAnalyticsSummary {
  slug: string;
  title: string;
  latestVersion: string;
  publishedVersion: string | null;
  windowDays: number;
  totals: {
    views: number;
    uniqueReaders: number;
    identifiedReaders: number;
    presentationStarts: number;
    pdfExports: number;
    avgDurationSeconds: number;
  };
  devices: Record<AnalyticsDeviceType, number>;
  sections: SectionEngagementStat[];
  readers: ReaderEngagementStat[];
  recipients: AuthorizedRecipientStatus[];
  dailyViews: DailyViewPoint[];
}

// --- V2: Galeria de Templates AuronForge (US-27) ---
export type ArtifactTemplateCategory = "comercial" | "executivo" | "analise" | "engenharia";

export interface ArtifactTemplateSummary {
  id: string;
  name: string;
  category: ArtifactTemplateCategory;
  type: ArtifactType;
  description: string;
  audience: string;
  highlights: string[];
  defaultLabels: string[];
  sectionPreview: string[];
  estimatedReadMinutes: number;
}

export interface ArtifactTemplateDefinition extends ArtifactTemplateSummary {
  entryFile: string;
  renderContent: (vars: {
    title: string;
    clientName: string;
    authorName: string;
    dateLabel: string;
  }) => string;
  renderContextMarkdown: () => string;
  renderPrompt: (vars?: { clientName?: string; topic?: string }) => string;
}

export interface ArtifactTemplateKit {
  template: ArtifactTemplateSummary;
  entryFile: string;
  exampleFilename: string;
  contextFilename: string;
  promptFilename: string;
  exampleContent: string;
  contextMarkdown: string;
  promptText: string;
}

// --- V2: SSO Unificado do Hub AuronForge & Escala (US-25 / US-28) ---
export type StorageDriverKind = "local" | "s3";

export interface HubModuleEntry {
  id: string;
  name: string;
  tagline: string;
  url: string | null;
  status: "active" | "coming_soon";
  ssoEnabled: boolean;
}

export interface HubManifest {
  hub: "AuronForge";
  module: {
    id: "minerva";
    name: "Minerva";
    version: string;
    baseUrl: string;
  };
  sso: {
    cookieName: string;
    cookieDomain: string | null;
    identityEndpoint: string;
    handoffEndpoint: string;
    oauthProviders: Array<"google" | "microsoft">;
    otpFallback: true;
  };
  capabilities: {
    mcpRemoteEndpoint: string;
    storageDriver: StorageDriverKind;
    s3Configured: boolean;
    subdomainsEnabled: boolean;
    baseDomain: string | null;
    templatesCount: number;
    analyticsEnabled: true;
  };
  modules: HubModuleEntry[];
}

export interface HubIdentityResponse {
  authenticated: boolean;
  hub: "AuronForge";
  module: "minerva";
  user: SessionUser | null;
  cookieDomain: string | null;
}

// --- v2.1: Personal / Scoped API Keys for MCP & APIs (RM-08) ---
export interface ApiKeyRecord {
  id: string;
  userEmail: string;
  name: string;
  keyPrefix: string;
  createdByEmail: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface CreateApiKeyResult {
  apiKey: ApiKeyRecord;
  secretKey: string;
}
