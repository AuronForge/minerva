import { cookies } from "next/headers";
import { DashboardClient } from "@/components/DashboardClient";
import { Navbar } from "@/components/Navbar";
import { listArtifactsForUser } from "@/lib/artifacts";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { listProjectsForUser } from "@/lib/projects";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const user = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  const [{ items }, projects] = await Promise.all([
    listArtifactsForUser({ limit: 100, offset: 0 }, user),
    listProjectsForUser(user),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />
      <DashboardClient initialItems={items} projects={projects} user={user} />
    </div>
  );
}
