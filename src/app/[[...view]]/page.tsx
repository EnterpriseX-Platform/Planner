import { listOptions, listTasks, listUserWorkspaces, listTimeOffs, listHolidays, listDependencies } from "../actions";
import { listTeams, listRequests, listSkills, listDepartments, listPeopleWithDetail } from "../actions-org";
import Workspace from "@/components/Workspace";
import { requireWorkspace } from "@/lib/workspace";
import { getCurrentUser } from "@/lib/workspace";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const VALID_VIEWS = ["plan", "requests", "capacity", "me", "admin", "list", "grid", "timeline", "calendar", "workload", "activity"] as const;
type ViewSlug = (typeof VALID_VIEWS)[number];

export default async function Page({
  params,
}: {
  params: Promise<{ view?: string[] }>;
}) {
  const { view } = await params;
  const slug = view?.[0];
  const initialView: ViewSlug | "dashboard" =
    slug && (VALID_VIEWS as readonly string[]).includes(slug) ? (slug as ViewSlug) : "dashboard";
  await requireWorkspace();
  const [tasks, options, workspaces, user, timeOffs, holidays, dependencies, teamsRaw, requests, skills, departmentsRaw, peopleDetail] = await Promise.all([
    listTasks(),
    listOptions(),
    listUserWorkspaces(),
    getCurrentUser(),
    listTimeOffs(),
    listHolidays(),
    listDependencies(),
    listTeams(),
    listRequests(),
    listSkills(),
    listDepartments(),
    listPeopleWithDetail(),
  ]);
  const departments = departmentsRaw.map((d) => ({
    id: d.id,
    name: d.name,
    color: d.color,
    teams: d.teams.map((t) => ({ id: t.id, name: t.name, color: t.color })),
  }));
  const teams = teamsRaw.map((t) => ({
    id: t.id,
    name: t.name,
    color: t.color,
    departmentId: t.departmentId,
    departmentName: t.department.name,
  }));

  // pull recent activity for the dashboard (cheap)
  const activity = await prisma.activityLog.findMany({
    where: { workspaceId: workspaces.current.id },
    orderBy: { createdAt: "desc" },
    take: 12,
    include: { actor: { select: { name: true, email: true } } },
  });

  const serializedTasks = tasks.map((t) => ({
    ...t,
    startAt: t.startAt.toISOString(),
    endAt: t.endAt.toISOString(),
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));
  const people = options.people.map((p) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
  }));
  const tags = options.tags;
  const projects = options.projects;

  const serializedActivity = activity.map((a) => ({
    id: a.id,
    action: a.action,
    entityType: a.entityType,
    entityId: a.entityId,
    actor: a.actor?.name || a.actor?.email || "unknown",
    actorUserId: a.actorUserId,
    diff: a.diff ?? null,
    createdAt: a.createdAt.toISOString(),
  }));

  return (
    <Workspace
      tasks={serializedTasks as never}
      people={people as never}
      tags={tags as never}
      projects={projects as never}
      workspaces={workspaces as never}
      user={{
        id: user!.id,
        email: user!.email,
        name: user!.name,
        image: user!.image,
      }}
      activity={serializedActivity}
      timeOffs={timeOffs}
      holidays={holidays}
      dependencies={dependencies}
      initialView={initialView}
      teams={teams}
      requests={requests}
      skills={skills.map((s) => ({ id: s.id, name: s.name, category: s.category }))}
      departments={departments}
      peopleDetail={peopleDetail}
    />
  );
}
