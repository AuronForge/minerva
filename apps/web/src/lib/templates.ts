import {
  getArtifactTemplateById,
  instantiateTemplateSchema,
  type InstantiateTemplateInput,
  type PublishArtifactResult,
  type SessionUser,
} from "@minerva/shared";
import { publishArtifact } from "./artifacts";

export async function instantiateTemplateArtifact(
  templateId: string,
  rawInput: InstantiateTemplateInput,
  actor: SessionUser,
  options: { baseUrl?: string; forceDraft?: boolean } = {}
): Promise<PublishArtifactResult> {
  const tpl = getArtifactTemplateById(templateId);
  if (!tpl) {
    throw new Error(`Template "${templateId}" não encontrado.`);
  }

  const input = instantiateTemplateSchema.parse(rawInput);
  const dateLabel = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const content = tpl.renderContent({
    title: input.title,
    clientName: input.clientName?.trim() || "Cliente / Parceiro",
    authorName: input.authorName?.trim() || actor.name || actor.email,
    dateLabel,
  });

  const mergedLabels = Array.from(
    new Set([
      ...tpl.defaultLabels,
      ...(input.labels || []).map((l) => l.trim().toLowerCase()).filter(Boolean),
    ])
  ).slice(0, 15);

  return publishArtifact(
    {
      title: input.title,
      description: input.description?.trim() || tpl.description,
      slug: input.slug,
      projectSlug: input.projectSlug ?? undefined,
      type: tpl.type,
      accessMode: input.accessMode,
      labels: mergedLabels,
      status: options.forceDraft ? "draft" : input.status,
      entryFile: tpl.entryFile,
      content,
      changelog: `Criado a partir do template "${tpl.name}"`,
      allowUpdate: false,
    },
    actor,
    options
  );
}
