import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const COOKIE = "planner-workspace";

export type RoleName = "OWNER" | "ADMIN" | "MANAGER" | "MEMBER" | "VIEWER";

const RANK: Record<RoleName, number> = {
  OWNER: 5,
  ADMIN: 4,
  MANAGER: 3,
  MEMBER: 2,
  VIEWER: 1,
};

export async function getCurrentUser() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;
  return {
    id: userId,
    email: session!.user!.email ?? "",
    name: session!.user!.name ?? null,
    image: session!.user!.image ?? null,
  };
}

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/signin");
  return u;
}

export async function getCurrentWorkspace(): Promise<{
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  role: RoleName;
  userId: string;
} | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const store = await cookies();
  const wanted = store.get(COOKIE)?.value ?? null;

  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: user.id },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) return null;

  const chosen =
    (wanted && memberships.find((m) => m.workspaceId === wanted)) ||
    memberships[0];

  return {
    workspaceId: chosen.workspaceId,
    workspaceName: chosen.workspace.name,
    workspaceSlug: chosen.workspace.slug,
    role: chosen.role as RoleName,
    userId: user.id,
  };
}

export async function requireWorkspace() {
  const ws = await getCurrentWorkspace();
  if (!ws) redirect("/signup");
  return ws;
}

export function roleAtLeast(role: RoleName, min: RoleName) {
  return RANK[role] >= RANK[min];
}

export async function requireRole(min: RoleName) {
  const ws = await requireWorkspace();
  if (!roleAtLeast(ws.role, min)) {
    throw new Error(`Forbidden: requires ${min} or higher, have ${ws.role}`);
  }
  return ws;
}

export async function setWorkspaceCookie(workspaceId: string) {
  const store = await cookies();
  store.set(COOKIE, workspaceId, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
