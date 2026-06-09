import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import SharedView from "./SharedView";

export const dynamic = "force-dynamic";

type Params = { token: string };

export default async function Page({ params }: { params: Promise<Params> }) {
  const { token } = await params;
  const link = await prisma.shareLink.findUnique({
    where: { token },
    include: { workspace: true },
  });
  if (!link) notFound();
  if (link.expiresAt && link.expiresAt.getTime() < Date.now()) notFound();

  const scope = (link.scope as { personId?: string; tagId?: string } | null) ?? null;
  const where: Record<string, unknown> = { workspaceId: link.workspaceId };
  if (scope?.tagId) where.tags = { some: { tagId: scope.tagId } };
  if (scope?.personId) where.assignments = { some: { personId: scope.personId } };

  const tasks = await prisma.task.findMany({
    where,
    orderBy: { startAt: "asc" },
    include: {
      assignments: { include: { person: true } },
      tags: { include: { tag: true } },
    },
  });
  const people = await prisma.person.findMany({
    where: { workspaceId: link.workspaceId },
    orderBy: { name: "asc" },
  });

  const serializedTasks = tasks.map((t) => ({
    ...t,
    startAt: t.startAt.toISOString(),
    endAt: t.endAt.toISOString(),
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));
  const serializedPeople = people.map((p) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
  }));

  return (
    <SharedView
      workspaceName={link.workspace.name}
      tasks={serializedTasks as never}
      people={serializedPeople as never}
    />
  );
}
