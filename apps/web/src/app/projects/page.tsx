import { cookies } from "next/headers";
import { Navbar } from "@/components/Navbar";
import { ProjectsClient } from "@/components/ProjectsClient";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { listProjectsForUser } from "@/lib/projects";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const cookieStore = await cookies();
  const user = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  const projects = await listProjectsForUser(user);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />
      <ProjectsClient initialProjects={projects} user={user} />
    </div>
  );
}
