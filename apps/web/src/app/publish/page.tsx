import { cookies } from "next/headers";
import { Navbar } from "@/components/Navbar";
import { PublishForm } from "@/components/PublishForm";
import { getArtifactDetailForUser } from "@/lib/artifacts";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { listProjectsForUser } from "@/lib/projects";

export const dynamic = "force-dynamic";

export default async function PublishPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const cookieStore = await cookies();
  const user = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  const { slug } = await searchParams;

  const [existing, projects] = await Promise.all([
    slug && user ? getArtifactDetailForUser(slug, user) : Promise.resolve(null),
    listProjectsForUser(user),
  ]);

  const editableExisting =
    existing && (existing.role === "owner" || existing.role === "editor")
      ? existing.detail
      : null;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />
      <PublishForm user={user} projects={projects} existingArtifact={editableExisting} />
    </div>
  );
}
