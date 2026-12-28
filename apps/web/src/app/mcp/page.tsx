import path from "node:path";
import { cookies } from "next/headers";
import { McpGuideClient } from "@/components/McpGuideClient";
import { Navbar } from "@/components/Navbar";
import { listApiKeysForUser } from "@/lib/api-keys";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { getConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function McpPage() {
  const cookieStore = await cookies();
  const user = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  const config = getConfig();
  const localMcpPath = path.resolve(process.cwd(), "../mcp-local/dist/index.js");
  const initialKeys = user ? await listApiKeysForUser(user) : [];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />
      <McpGuideClient
        baseUrl={config.baseUrl}
        localMcpPath={localMcpPath}
        user={user}
        initialKeys={initialKeys}
      />
    </div>
  );
}
