import type {
  ArtifactAnalyticsSummary,
  ArtifactDetail,
  ArtifactTemplateKit,
  ArtifactTemplateSummary,
  InstantiateTemplateInput,
  ListArtifactsQuery,
  ProjectSummary,
  PublicArtifactSummary,
  PublishArtifactInput,
  PublishArtifactResult,
  UpdateArtifactInput,
} from "@minerva/shared";

export class MinervaApiClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.apiKey = apiKey;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${this.apiKey}`);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = { error: text };
    }

    if (!res.ok) {
      const errMsg =
        parsed && typeof parsed === "object" && "error" in parsed
          ? String((parsed as { error: unknown }).error)
          : `HTTP ${res.status} ${res.statusText}`;
      throw new Error(`Minerva API error (${res.status}): ${errMsg}`);
    }

    return parsed as T;
  }

  async publish(input: PublishArtifactInput): Promise<PublishArtifactResult> {
    return this.request<PublishArtifactResult>("/api/artifacts?source=mcp", {
      method: "POST",
      body: JSON.stringify({ ...input, status: "draft" }),
    });
  }

  async listProjects(): Promise<{ items: ProjectSummary[]; total: number }> {
    return this.request("/api/projects");
  }

  async list(
    query: ListArtifactsQuery = {}
  ): Promise<{ items: PublicArtifactSummary[]; total: number }> {
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.type) params.set("type", query.type);
    if (query.accessMode) params.set("accessMode", query.accessMode);
    if (query.status) params.set("status", query.status);
    if (query.projectSlug) params.set("projectSlug", query.projectSlug);
    if (query.label) params.set("label", query.label);
    if (query.limit) params.set("limit", String(query.limit));
    if (query.offset) params.set("offset", String(query.offset));
    const qs = params.toString();
    return this.request(`/api/artifacts${qs ? `?${qs}` : ""}`);
  }

  async get(slug: string): Promise<ArtifactDetail> {
    return this.request(`/api/artifacts/${encodeURIComponent(slug)}`);
  }

  async readContent(
    slug: string,
    version?: string
  ): Promise<{
    slug: string;
    title: string;
    version: string;
    status: string;
    entryFile: string;
    files: Array<{ path: string; mimeType: string; content: string }>;
  }> {
    const qs = version ? `?v=${encodeURIComponent(version)}` : "";
    return this.request(`/api/artifacts/${encodeURIComponent(slug)}/content${qs}`);
  }

  async listComments(
    slug: string,
    filter?: { version?: string; status?: "open" | "resolved" }
  ): Promise<{
    slug: string;
    title: string;
    total: number;
    openCount: number;
    comments: unknown[];
  }> {
    const params = new URLSearchParams({ mcp: "1" });
    if (filter?.version) params.set("version", filter.version);
    if (filter?.status) params.set("status", filter.status);
    return this.request(`/api/artifacts/${encodeURIComponent(slug)}/comments?${params.toString()}`);
  }

  async listTemplates(): Promise<{ items: ArtifactTemplateSummary[]; total: number }> {
    return this.request("/api/templates");
  }

  async getTemplateKit(
    templateId: string,
    vars?: { clientName?: string; topic?: string }
  ): Promise<ArtifactTemplateKit> {
    const params = new URLSearchParams();
    if (vars?.clientName) params.set("clientName", vars.clientName);
    if (vars?.topic) params.set("topic", vars.topic);
    const qs = params.toString();
    return this.request(`/api/templates/${encodeURIComponent(templateId)}${qs ? `?${qs}` : ""}`);
  }

  async createFromTemplate(
    templateId: string,
    input: InstantiateTemplateInput
  ): Promise<PublishArtifactResult> {
    return this.request(`/api/templates/${encodeURIComponent(templateId)}/instantiate?source=mcp`, {
      method: "POST",
      body: JSON.stringify({ ...input, status: "draft" }),
    });
  }

  async getAnalytics(slug: string, days = 30): Promise<ArtifactAnalyticsSummary> {
    return this.request(`/api/artifacts/${encodeURIComponent(slug)}/analytics?days=${days}`);
  }

  async update(slug: string, patch: UpdateArtifactInput): Promise<PublicArtifactSummary> {
    return this.request(`/api/artifacts/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }

  async delete(slug: string): Promise<{ deleted: boolean; slug: string }> {
    return this.request(`/api/artifacts/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    });
  }
}
