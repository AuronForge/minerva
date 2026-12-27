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
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary extends ProjectRecord {
  artifactCount: number;
  url: string;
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
