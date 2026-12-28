import { listArtifactTemplates, type HubManifest } from "@minerva/shared";
import { SESSION_COOKIE_NAME } from "./auth";
import { getConfig } from "./config";
import { getEnabledOAuthProviders } from "./oauth";
import { getStorageInfo } from "./storage";

export function buildHubManifest(baseUrlOverride?: string): HubManifest {
  const cfg = getConfig();
  const baseUrl = (baseUrlOverride || cfg.baseUrl).replace(/\/+$/, "");
  const storage = getStorageInfo();

  const oauthStatus = getEnabledOAuthProviders();
  const oauthProviders: Array<"google" | "microsoft"> = [];
  if (oauthStatus.google) oauthProviders.push("google");
  if (oauthStatus.microsoft) oauthProviders.push("microsoft");

  return {
    hub: "AuronForge",
    module: {
      id: "minerva",
      name: "Minerva",
      version: "1.1.0",
      baseUrl,
    },
    sso: {
      cookieName: SESSION_COOKIE_NAME,
      cookieDomain: cfg.cookieDomain,
      identityEndpoint: `${baseUrl}/api/hub/identity`,
      handoffEndpoint: `${baseUrl}/api/hub/handoff`,
      oauthProviders,
      otpFallback: true,
    },
    capabilities: {
      mcpRemoteEndpoint: `${baseUrl}/api/mcp`,
      storageDriver: storage.driver,
      s3Configured: storage.s3Configured,
      subdomainsEnabled: cfg.enableSubdomains,
      baseDomain: cfg.baseDomain,
      templatesCount: listArtifactTemplates().length,
      analyticsEnabled: true,
    },
    modules: cfg.hubModules,
  };
}
