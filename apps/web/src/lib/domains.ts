const RESERVED_SUBDOMAINS = new Set(["www", "app", "minerva", "api", "artifacts", "hub", "static", "cdn"]);
const RESERVED_ROOT_PATHS = new Set([
  "api",
  "_next",
  "artifacts",
  "projects",
  "publish",
  "templates",
  "mcp",
  "brand",
  "favicon.ico",
  "icon.svg",
]);

export function stripPort(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, "");
}

export interface SubdomainResolution {
  kind: "artifact" | "project" | "none";
  rewritePath?: string;
  slug?: string;
}

/**
 * Resolves subdomain requests against MINERVA_BASE_DOMAIN:
 * - <artifact-slug>.artifacts.<baseDomain>/ -> /artifacts/<artifact-slug>
 * - <project-slug>.<baseDomain>/            -> /projects/<project-slug>
 * - <project-slug>.<baseDomain>/<art-slug>  -> /artifacts/<art-slug>
 */
export function resolveSubdomainPath(
  rawHost: string | null,
  pathname: string,
  rawBaseDomain: string | null
): SubdomainResolution {
  if (!rawHost || !rawBaseDomain) return { kind: "none" };
  const host = stripPort(rawHost);
  const baseDomain = stripPort(rawBaseDomain);
  if (!host || !baseDomain || host === baseDomain || !host.endsWith(`.${baseDomain}`)) {
    return { kind: "none" };
  }

  const firstSeg = pathname.replace(/^\/+/, "").split("/")[0] || "";
  if (firstSeg && RESERVED_ROOT_PATHS.has(firstSeg)) {
    return { kind: "none" };
  }

  const subPart = host.slice(0, -(baseDomain.length + 1));
  const labels = subPart.split(".").filter(Boolean);

  // Pattern 1: <artifact-slug>.artifacts.<baseDomain>
  if (labels.length === 2 && labels[1] === "artifacts") {
    const artifactSlug = labels[0];
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(artifactSlug) && (pathname === "/" || pathname === "")) {
      return { kind: "artifact", slug: artifactSlug, rewritePath: `/artifacts/${artifactSlug}` };
    }
    return { kind: "none" };
  }

  // Pattern 2: <project-slug>.<baseDomain>
  if (labels.length === 1) {
    const projectSlug = labels[0];
    if (RESERVED_SUBDOMAINS.has(projectSlug) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(projectSlug)) {
      return { kind: "none" };
    }
    if (pathname === "/" || pathname === "") {
      return { kind: "project", slug: projectSlug, rewritePath: `/projects/${projectSlug}` };
    }
    const cleanPath = pathname.replace(/^\/+|\/+$/g, "");
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanPath)) {
      return { kind: "artifact", slug: cleanPath, rewritePath: `/artifacts/${cleanPath}` };
    }
  }

  return { kind: "none" };
}

export function buildProjectSubdomainUrl(
  projectSlug: string,
  customDomain: string | null | undefined,
  baseUrl: string,
  baseDomain: string | null
): string | null {
  const proto = baseUrl.startsWith("https://") ? "https" : "http";
  if (customDomain) {
    return `${proto}://${customDomain}`;
  }
  if (baseDomain) {
    return `${proto}://${projectSlug}.${baseDomain}`;
  }
  return null;
}

export function buildArtifactSubdomainUrl(
  artifactSlug: string,
  projectSlug: string | null | undefined,
  projectCustomDomain: string | null | undefined,
  baseUrl: string,
  baseDomain: string | null
): string | null {
  const proto = baseUrl.startsWith("https://") ? "https" : "http";
  if (projectCustomDomain) {
    return `${proto}://${projectCustomDomain}/${artifactSlug}`;
  }
  if (baseDomain) {
    if (projectSlug) {
      return `${proto}://${projectSlug}.${baseDomain}/${artifactSlug}`;
    }
    return `${proto}://${artifactSlug}.artifacts.${baseDomain}`;
  }
  return null;
}
