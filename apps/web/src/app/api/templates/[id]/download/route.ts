import { NextResponse } from "next/server";
import { buildArtifactTemplateKit } from "@minerva/shared";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(req.url);
  const kind = (url.searchParams.get("kind") || "example").toLowerCase();
  const clientName = url.searchParams.get("clientName") || undefined;
  const topic = url.searchParams.get("topic") || undefined;

  const kit = buildArtifactTemplateKit(id, { clientName, topic });
  if (!kit) {
    return NextResponse.json({ error: `Template "${id}" não encontrado.` }, { status: 404 });
  }

  let content: string;
  let filename: string;
  let contentType: string;

  if (kind === "context") {
    content = kit.contextMarkdown;
    filename = kit.contextFilename;
    contentType = "text/markdown; charset=utf-8";
  } else if (kind === "prompt") {
    content = kit.promptText;
    filename = kit.promptFilename;
    contentType = "text/markdown; charset=utf-8";
  } else if (kind === "example") {
    content = kit.exampleContent;
    filename = kit.exampleFilename;
    contentType =
      kit.template.type === "html"
        ? "text/html; charset=utf-8"
        : "text/markdown; charset=utf-8";
  } else {
    return NextResponse.json(
      { error: "Parâmetro 'kind' inválido. Use 'example', 'context' ou 'prompt'." },
      { status: 400 }
    );
  }

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
