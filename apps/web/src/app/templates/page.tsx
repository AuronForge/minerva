import { listArtifactTemplates } from "@minerva/shared";
import { cookies } from "next/headers";
import { Navbar } from "@/components/Navbar";
import { TemplatesGalleryClient } from "@/components/TemplatesGalleryClient";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { listProjectsForUser } from "@/lib/projects";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const cookieStore = await cookies();
  const user = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  const templates = listArtifactTemplates();
  const projects = user ? await listProjectsForUser(user) : [];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <Navbar user={user} />
      <TemplatesGalleryClient templates={templates} projects={projects} user={user} />
    </div>
  );
}
