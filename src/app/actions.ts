"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import {
  requireWorkspace,
  requireRole,
  setWorkspaceCookie,
  type RoleName,
} from "@/lib/workspace";
import { logActivity, diffObject } from "@/lib/activity";
import { publish } from "@/lib/events";

async function emitChange(workspaceId: string, userId: string, type = "data.change") {
  try { publish(workspaceId, { type, actorUserId: userId }); } catch {}
}

export type AssignmentInput = { personId: string; role: string; amount: number };

export type TaskInput = {
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  status?: string;
  color?: string | null;
  parentId?: string | null;
  storyPoints?: number | null;
  complexity?: string | null;
  priority?: string | null;
  estimateHours?: number | null;
  progress?: number | null;
  planeIssueUrl?: string | null;
  planeIssueUrls?: string[];
  assignments: AssignmentInput[];
  tagIds: string[];
};

// ---------------------------------------------------------------------------
// Workspace metadata (for UI)
// ---------------------------------------------------------------------------

export async function listUserWorkspaces() {
  const ws = await requireWorkspace();
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: ws.userId },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });
  return {
    current: {
      id: ws.workspaceId,
      name: ws.workspaceName,
      slug: ws.workspaceSlug,
      role: ws.role as RoleName,
    },
    all: memberships.map((m) => ({
      id: m.workspaceId,
      name: m.workspace.name,
      slug: m.workspace.slug,
      role: m.role as RoleName,
    })),
  };
}

export async function switchWorkspace(workspaceId: string) {
  const ws = await requireWorkspace();
  const ok = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: ws.userId } },
  });
  if (!ok) throw new Error("Not a member of that workspace");
  await setWorkspaceCookie(workspaceId);
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function createWorkspace(name: string) {
  const user = (await requireWorkspace()).userId;
  const baseSlug =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "workspace";
  let slug = baseSlug;
  while (await prisma.workspace.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
  }
  const ws = await prisma.workspace.create({ data: { name, slug } });
  await prisma.workspaceMember.create({
    data: { workspaceId: ws.id, userId: user, role: "OWNER" },
  });
  await setWorkspaceCookie(ws.id);
  await logActivity(ws.id, user, "create", "workspace", ws.id, { name });
  revalidatePath("/"); await emitChange(ws.id, user);
  return { id: ws.id, slug: ws.slug };
}

// ---------------------------------------------------------------------------
// Options / Tasks
// ---------------------------------------------------------------------------

export async function listOptions() {
  const ws = await requireWorkspace();
  const [people, tagsRaw, projectsRaw] = await Promise.all([
    prisma.person.findMany({
      where: { workspaceId: ws.workspaceId },
      orderBy: { name: "asc" },
    }),
    prisma.tag.findMany({
      where: { workspaceId: ws.workspaceId },
      orderBy: { name: "asc" },
      include: { leads: true },
    }),
    prisma.project.findMany({
      where: { workspaceId: ws.workspaceId },
      orderBy: { name: "asc" },
      include: { modules: { orderBy: { name: "asc" } } },
    }),
  ]);
  const tags = tagsRaw.map((t) => ({
    id: t.id,
    name: t.name,
    color: t.color,
    kind: t.kind,
    leadIds: t.leads.map((l) => l.personId),
  }));
  const projects = projectsRaw.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    planeWorkspace: p.planeWorkspace,
    planeProjectId: p.planeProjectId,
    modules: p.modules.map((m) => ({
      id: m.id,
      name: m.name,
      color: m.color,
      projectId: m.projectId,
    })),
  }));
  return { people, tags, projects };
}

export async function listTasks() {
  const ws = await requireWorkspace();
  return prisma.task.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { startAt: "asc" },
    include: {
      assignments: { include: { person: true } },
      tags: { include: { tag: true } },
    },
  });
}

// ---------------------------------------------------------------------------
// Projects / Modules
// ---------------------------------------------------------------------------

export async function createProject(data: {
  name: string;
  color?: string | null;
  planeWorkspace?: string | null;
  planeProjectId?: string | null;
}) {
  const ws = await requireRole("MANAGER");
  const row = await prisma.project.create({
    data: {
      name: data.name,
      color: data.color ?? null,
      planeWorkspace: data.planeWorkspace ?? null,
      planeProjectId: data.planeProjectId ?? null,
      workspaceId: ws.workspaceId,
    },
  });
  await logActivity(ws.workspaceId, ws.userId, "create", "project", row.id, { name: row.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function updateProject(
  id: string,
  data: { name?: string; color?: string | null; planeWorkspace?: string | null; planeProjectId?: string | null },
) {
  const ws = await requireRole("MANAGER");
  const before = await prisma.project.findFirst({ where: { id, workspaceId: ws.workspaceId } });
  const after = await prisma.project.update({
    where: { id, workspaceId: ws.workspaceId },
    data,
  });
  await logActivity(
    ws.workspaceId,
    ws.userId,
    "update",
    "project",
    id,
    diffObject(before as never, after as never, ["name", "color", "planeWorkspace", "planeProjectId"] as never),
  );
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deleteProject(id: string) {
  const ws = await requireRole("MANAGER");
  const before = await prisma.project.findFirst({ where: { id, workspaceId: ws.workspaceId } });
  await prisma.project.delete({ where: { id, workspaceId: ws.workspaceId } });
  await logActivity(ws.workspaceId, ws.userId, "delete", "project", id, { name: before?.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function createModule(data: {
  projectId: string;
  name: string;
  color?: string | null;
}) {
  const ws = await requireRole("MANAGER");
  // confirm project belongs to workspace
  const p = await prisma.project.findFirst({
    where: { id: data.projectId, workspaceId: ws.workspaceId },
    select: { id: true },
  });
  if (!p) throw new Error("Project not found");
  const row = await prisma.module.create({
    data: { projectId: data.projectId, name: data.name, color: data.color ?? null },
  });
  await logActivity(ws.workspaceId, ws.userId, "create", "module", row.id, { name: row.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function updateModule(
  id: string,
  data: { name?: string; color?: string | null; projectId?: string },
) {
  const ws = await requireRole("MANAGER");
  const before = await prisma.module.findUnique({ where: { id } });
  const after = await prisma.module.update({ where: { id }, data });
  await logActivity(
    ws.workspaceId,
    ws.userId,
    "update",
    "module",
    id,
    diffObject(before as never, after as never, ["name", "color"] as never),
  );
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deleteModule(id: string) {
  const ws = await requireRole("MANAGER");
  const before = await prisma.module.findUnique({ where: { id } });
  await prisma.module.delete({ where: { id } });
  await logActivity(ws.workspaceId, ws.userId, "delete", "module", id, { name: before?.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// ---------------------------------------------------------------------------
// Tasks CRUD
// ---------------------------------------------------------------------------

function cleanTaskDetail(input: TaskInput) {
  return {
    storyPoints:
      input.storyPoints === null || input.storyPoints === undefined
        ? null
        : Number(input.storyPoints),
    complexity: input.complexity ?? null,
    priority: input.priority ?? null,
    estimateHours:
      input.estimateHours === null || input.estimateHours === undefined
        ? null
        : Number(input.estimateHours),
    progress:
      input.progress === null || input.progress === undefined
        ? 0
        : Math.max(0, Math.min(100, Math.floor(Number(input.progress)))),
    planeIssueUrl: input.planeIssueUrl?.trim() ? input.planeIssueUrl.trim() : null,
    planeIssueUrls: (input.planeIssueUrls ?? [])
      .map((u) => (u ?? "").trim())
      .filter((u) => u.length > 0),
  };
}

export async function createTask(input: TaskInput) {
  const ws = await requireRole("MEMBER");
  const task = await prisma.task.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      status: input.status ?? "TODO",
      color: input.color ?? null,
      parentId: input.parentId ?? null,
      workspaceId: ws.workspaceId,
      ...cleanTaskDetail(input),
      assignments: {
        create: input.assignments.map((a) => ({
          personId: a.personId,
          role: a.role,
          amount: a.amount,
        })),
      },
      tags: { create: input.tagIds.map((tagId) => ({ tagId })) },
    },
  });
  await logActivity(ws.workspaceId, ws.userId, "create", "task", task.id, {
    title: task.title,
    status: task.status,
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
  return task.id;
}

export async function updateTask(id: string, input: TaskInput) {
  const ws = await requireRole("MEMBER");
  // Ensure task is in this workspace
  const existing = await prisma.task.findFirst({
    where: { id, workspaceId: ws.workspaceId },
  });
  if (!existing) throw new Error("Task not found");

  await prisma.$transaction([
    prisma.assignment.deleteMany({ where: { taskId: id } }),
    prisma.tagOnTask.deleteMany({ where: { taskId: id } }),
    prisma.task.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description ?? null,
        startAt: new Date(input.startAt),
        endAt: new Date(input.endAt),
        status: input.status ?? "TODO",
        color: input.color ?? null,
        parentId: input.parentId ?? null,
        ...cleanTaskDetail(input),
        assignments: {
          create: input.assignments.map((a) => ({
            personId: a.personId,
            role: a.role,
            amount: a.amount,
          })),
        },
        tags: { create: input.tagIds.map((tagId) => ({ tagId })) },
      },
    }),
  ]);
  const after = await prisma.task.findUnique({ where: { id } });
  await logActivity(
    ws.workspaceId,
    ws.userId,
    "update",
    "task",
    id,
    diffObject(existing as never, after as never, [
      "title",
      "status",
      "priority",
      "progress",
      "startAt",
      "endAt",
    ] as never),
  );
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function moveTask(
  id: string,
  payload: {
    startAt: string;
    endAt: string;
    personIdNew?: string | null;
    personIdOld?: string | null;
  },
) {
  const ws = await requireRole("MEMBER");
  const before = await prisma.task.findFirst({ where: { id, workspaceId: ws.workspaceId } });
  await prisma.task.update({
    where: { id, workspaceId: ws.workspaceId },
    data: { startAt: new Date(payload.startAt), endAt: new Date(payload.endAt) },
  });
  await logActivity(ws.workspaceId, ws.userId, "move", "task", id, {
    before: { startAt: before?.startAt, endAt: before?.endAt },
    after: { startAt: payload.startAt, endAt: payload.endAt },
  });
  if (
    payload.personIdNew &&
    payload.personIdOld &&
    payload.personIdNew !== payload.personIdOld
  ) {
    const a = await prisma.assignment.findFirst({
      where: { taskId: id, personId: payload.personIdOld },
    });
    if (a) {
      const existing = await prisma.assignment.findFirst({
        where: { taskId: id, personId: payload.personIdNew, role: a.role },
      });
      if (!existing) {
        await prisma.assignment.update({
          where: { id: a.id },
          data: { personId: payload.personIdNew },
        });
      }
    }
  }
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deleteTask(id: string) {
  const ws = await requireRole("MEMBER");
  const before = await prisma.task.findFirst({ where: { id, workspaceId: ws.workspaceId } });
  await prisma.task.delete({ where: { id, workspaceId: ws.workspaceId } });
  await logActivity(ws.workspaceId, ws.userId, "delete", "task", id, { title: before?.title });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// ---------------------------------------------------------------------------
// People / Tags
// ---------------------------------------------------------------------------

export async function createPerson(data: {
  name: string;
  skills?: string | null;
  color?: string | null;
}) {
  const ws = await requireRole("MANAGER");
  const row = await prisma.person.create({ data: { ...data, workspaceId: ws.workspaceId } });
  await logActivity(ws.workspaceId, ws.userId, "create", "person", row.id, { name: row.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function updatePerson(
  id: string,
  data: { name: string; skills?: string | null; color?: string | null },
) {
  const ws = await requireRole("MANAGER");
  const before = await prisma.person.findFirst({ where: { id, workspaceId: ws.workspaceId } });
  const after = await prisma.person.update({
    where: { id, workspaceId: ws.workspaceId },
    data,
  });
  await logActivity(
    ws.workspaceId,
    ws.userId,
    "update",
    "person",
    id,
    diffObject(before as never, after as never, ["name", "skills", "color"] as never),
  );
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deletePerson(id: string) {
  const ws = await requireRole("MANAGER");
  const before = await prisma.person.findFirst({ where: { id, workspaceId: ws.workspaceId } });
  await prisma.person.delete({ where: { id, workspaceId: ws.workspaceId } });
  await logActivity(ws.workspaceId, ws.userId, "delete", "person", id, { name: before?.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function upsertTag(
  name: string,
  extra: { color?: string | null; kind?: string | null; leadPersonIds?: string[] } = {},
) {
  const ws = await requireRole("MEMBER");
  const existing = await prisma.tag.findFirst({
    where: { name, workspaceId: ws.workspaceId },
  });
  let row;
  if (existing) {
    row = await prisma.tag.update({
      where: { id: existing.id },
      data: {
        color: extra.color ?? undefined,
        kind: extra.kind ?? undefined,
        ...(extra.leadPersonIds
          ? {
              leads: {
                deleteMany: {},
                create: extra.leadPersonIds.map((personId) => ({ personId })),
              },
            }
          : {}),
      },
    });
  } else {
    row = await prisma.tag.create({
      data: {
        name,
        color: extra.color ?? null,
        kind: extra.kind ?? null,
        workspaceId: ws.workspaceId,
        ...(extra.leadPersonIds?.length
          ? { leads: { create: extra.leadPersonIds.map((personId) => ({ personId })) } }
          : {}),
      },
    });
  }
  await logActivity(ws.workspaceId, ws.userId, existing ? "update" : "create", "tag", row.id, { name: row.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
  return row;
}

export async function updateTag(
  id: string,
  data: {
    name?: string;
    color?: string | null;
    kind?: string | null;
    leadPersonIds?: string[];
  },
) {
  const ws = await requireRole("MANAGER");
  const before = await prisma.tag.findFirst({ where: { id, workspaceId: ws.workspaceId } });
  await prisma.tag.update({
    where: { id, workspaceId: ws.workspaceId },
    data: {
      name: data.name,
      color: data.color,
      kind: data.kind,
      ...(data.leadPersonIds
        ? {
            leads: {
              deleteMany: {},
              create: data.leadPersonIds.map((personId) => ({ personId })),
            },
          }
        : {}),
    },
  });
  await logActivity(ws.workspaceId, ws.userId, "update", "tag", id, { before: { name: before?.name }, after: { name: data.name } });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deleteTag(id: string) {
  const ws = await requireRole("MANAGER");
  const before = await prisma.tag.findFirst({ where: { id, workspaceId: ws.workspaceId } });
  await prisma.tag.delete({ where: { id, workspaceId: ws.workspaceId } });
  await logActivity(ws.workspaceId, ws.userId, "delete", "tag", id, { name: before?.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function signOutAction() {
  const { signOut } = await import("@/auth");
  await signOut({ redirectTo: "/signin" });
}

// ---------------------------------------------------------------------------
// Time-off
// ---------------------------------------------------------------------------

export async function listTimeOffs() {
  const ws = await requireWorkspace();
  const rows = await prisma.timeOff.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { startAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    personId: r.personId,
    type: r.type,
    startAt: r.startAt.toISOString(),
    endAt: r.endAt.toISOString(),
    note: r.note,
  }));
}

export async function createTimeOff(data: {
  personId: string;
  type: string;
  startAt: string;
  endAt: string;
  note?: string | null;
}) {
  const ws = await requireRole("MANAGER");
  const row = await prisma.timeOff.create({
    data: {
      workspaceId: ws.workspaceId,
      personId: data.personId,
      type: data.type,
      startAt: new Date(data.startAt),
      endAt: new Date(data.endAt),
      note: data.note ?? null,
    },
  });
  await logActivity(ws.workspaceId, ws.userId, "create", "timeoff", row.id, {
    personId: data.personId,
    type: data.type,
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function updateTimeOff(
  id: string,
  data: { type?: string; startAt?: string; endAt?: string; note?: string | null },
) {
  const ws = await requireRole("MANAGER");
  const payload: Record<string, unknown> = {};
  if (data.type !== undefined) payload.type = data.type;
  if (data.startAt !== undefined) payload.startAt = new Date(data.startAt);
  if (data.endAt !== undefined) payload.endAt = new Date(data.endAt);
  if (data.note !== undefined) payload.note = data.note;
  await prisma.timeOff.update({
    where: { id, workspaceId: ws.workspaceId } as never,
    data: payload,
  });
  await logActivity(ws.workspaceId, ws.userId, "update", "timeoff", id, data);
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deleteTimeOff(id: string) {
  const ws = await requireRole("MANAGER");
  await prisma.timeOff.delete({ where: { id, workspaceId: ws.workspaceId } as never });
  await logActivity(ws.workspaceId, ws.userId, "delete", "timeoff", id);
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// ---------------------------------------------------------------------------
// Holidays
// ---------------------------------------------------------------------------

export async function listHolidays() {
  const ws = await requireWorkspace();
  const rows = await prisma.holiday.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { date: "asc" },
  });
  return rows.map((r) => ({
    id: r.id,
    date: r.date.toISOString(),
    name: r.name,
  }));
}

export async function createHoliday(data: { date: string; name: string }) {
  const ws = await requireRole("MANAGER");
  const row = await prisma.holiday.create({
    data: { workspaceId: ws.workspaceId, date: new Date(data.date), name: data.name },
  });
  await logActivity(ws.workspaceId, ws.userId, "create", "holiday", row.id, { name: data.name });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function updateHoliday(id: string, data: { date?: string; name?: string }) {
  const ws = await requireRole("MANAGER");
  const payload: Record<string, unknown> = {};
  if (data.date !== undefined) payload.date = new Date(data.date);
  if (data.name !== undefined) payload.name = data.name;
  await prisma.holiday.update({
    where: { id, workspaceId: ws.workspaceId } as never,
    data: payload,
  });
  await logActivity(ws.workspaceId, ws.userId, "update", "holiday", id, data);
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deleteHoliday(id: string) {
  const ws = await requireRole("MANAGER");
  await prisma.holiday.delete({ where: { id, workspaceId: ws.workspaceId } as never });
  await logActivity(ws.workspaceId, ws.userId, "delete", "holiday", id);
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

export async function listComments(taskId: string) {
  const ws = await requireWorkspace();
  const task = await prisma.task.findFirst({
    where: { id: taskId, workspaceId: ws.workspaceId },
    select: { id: true },
  });
  if (!task) throw new Error("Task not found");
  const rows = await prisma.comment.findMany({
    where: { taskId },
    orderBy: { createdAt: "asc" },
    include: { author: { select: { name: true, email: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    taskId: r.taskId,
    authorUserId: r.authorUserId,
    authorName: r.author.name || r.author.email,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function createComment(taskId: string, body: string) {
  const ws = await requireRole("MEMBER");
  const task = await prisma.task.findFirst({
    where: { id: taskId, workspaceId: ws.workspaceId },
    select: { id: true },
  });
  if (!task) throw new Error("Task not found");
  const c = await prisma.comment.create({
    data: { taskId, authorUserId: ws.userId, body },
  });
  await logActivity(ws.workspaceId, ws.userId, "comment.create", "task", taskId, {
    commentId: c.id,
    preview: body.slice(0, 80),
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
  return c.id;
}

export async function updateComment(id: string, body: string) {
  const ws = await requireRole("MEMBER");
  const before = await prisma.comment.findUnique({ where: { id } });
  if (!before) throw new Error("Comment not found");
  if (before.authorUserId !== ws.userId) {
    const roleRank = { OWNER: 5, ADMIN: 4, MANAGER: 3, MEMBER: 2, VIEWER: 1 };
    if (roleRank[ws.role] < roleRank.ADMIN) throw new Error("Forbidden");
  }
  await prisma.comment.update({ where: { id }, data: { body } });
  await logActivity(ws.workspaceId, ws.userId, "comment.update", "task", before.taskId, {
    commentId: id,
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deleteComment(id: string) {
  const ws = await requireRole("MEMBER");
  const before = await prisma.comment.findUnique({ where: { id } });
  if (!before) throw new Error("Comment not found");
  const roleRank = { OWNER: 5, ADMIN: 4, MANAGER: 3, MEMBER: 2, VIEWER: 1 };
  if (before.authorUserId !== ws.userId && roleRank[ws.role] < roleRank.ADMIN) {
    throw new Error("Forbidden");
  }
  await prisma.comment.delete({ where: { id } });
  await logActivity(ws.workspaceId, ws.userId, "comment.delete", "task", before.taskId, {
    commentId: id,
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export async function listActivity(opts: {
  skip?: number;
  take?: number;
  actorUserId?: string | null;
  entityType?: string | null;
  from?: string | null;
  to?: string | null;
} = {}) {
  const ws = await requireWorkspace();
  const where: Record<string, unknown> = { workspaceId: ws.workspaceId };
  if (opts.actorUserId) where.actorUserId = opts.actorUserId;
  if (opts.entityType) where.entityType = opts.entityType;
  if (opts.from || opts.to) {
    const range: Record<string, Date> = {};
    if (opts.from) range.gte = new Date(opts.from);
    if (opts.to) range.lte = new Date(opts.to);
    where.createdAt = range;
  }
  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: opts.skip ?? 0,
      take: Math.min(200, opts.take ?? 50),
      include: { actor: { select: { name: true, email: true } } },
    }),
    prisma.activityLog.count({ where }),
  ]);
  return {
    total,
    rows: rows.map((r) => ({
      id: r.id,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      actor: r.actor?.name || r.actor?.email || "unknown",
      actorUserId: r.actorUserId,
      diff: r.diff ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

// ---------------------------------------------------------------------------
// Task dependencies
// ---------------------------------------------------------------------------

export async function listDependencies() {
  const ws = await requireWorkspace();
  const rows = await prisma.taskDependency.findMany({
    where: { fromTask: { workspaceId: ws.workspaceId } },
  });
  return rows.map((r) => ({ id: r.id, fromTaskId: r.fromTaskId, toTaskId: r.toTaskId, type: r.type }));
}

export async function createDependency(fromTaskId: string, toTaskId: string) {
  const ws = await requireRole("MEMBER");
  if (fromTaskId === toTaskId) throw new Error("A task cannot depend on itself");
  const both = await prisma.task.findMany({
    where: { id: { in: [fromTaskId, toTaskId] }, workspaceId: ws.workspaceId },
    select: { id: true },
  });
  if (both.length !== 2) throw new Error("Tasks not in workspace");
  const row = await prisma.taskDependency.create({ data: { fromTaskId, toTaskId, type: "BLOCKS" } });
  await logActivity(ws.workspaceId, ws.userId, "create", "dependency", row.id, { fromTaskId, toTaskId });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function deleteDependency(id: string) {
  const ws = await requireRole("MEMBER");
  await prisma.taskDependency.delete({ where: { id } });
  await logActivity(ws.workspaceId, ws.userId, "delete", "dependency", id);
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// ---------------------------------------------------------------------------
// Share links
// ---------------------------------------------------------------------------

export async function listShareLinks() {
  const ws = await requireRole("MANAGER");
  const rows = await prisma.shareLink.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    token: r.token,
    scope: r.scope,
    expiresAt: r.expiresAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createShareLink(opts: { scope?: Record<string, unknown> | null; expiresAt?: string | null }) {
  const ws = await requireRole("MANAGER");
  const token = randomBytes(18).toString("base64url");
  const row = await prisma.shareLink.create({
    data: {
      workspaceId: ws.workspaceId,
      token,
      scope: (opts.scope ?? undefined) as never,
      expiresAt: opts.expiresAt ? new Date(opts.expiresAt) : null,
      createdBy: ws.userId,
    },
  });
  await logActivity(ws.workspaceId, ws.userId, "create", "sharelink", row.id);
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
  return { id: row.id, token: row.token };
}

export async function deleteShareLink(id: string) {
  const ws = await requireRole("MANAGER");
  await prisma.shareLink.delete({ where: { id, workspaceId: ws.workspaceId } as never });
  await logActivity(ws.workspaceId, ws.userId, "delete", "sharelink", id);
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// ---------------------------------------------------------------------------
// Bulk operations
// ---------------------------------------------------------------------------

export async function bulkUpdateStatus(ids: string[], status: string) {
  const ws = await requireRole("MEMBER");
  if (!ids.length) return { before: [] as { id: string; status: string }[] };
  const before = await prisma.task.findMany({
    where: { id: { in: ids }, workspaceId: ws.workspaceId },
    select: { id: true, status: true },
  });
  await prisma.task.updateMany({
    where: { id: { in: ids }, workspaceId: ws.workspaceId },
    data: { status },
  });
  await logActivity(ws.workspaceId, ws.userId, "bulk.status", "task", ids.join(","), {
    status,
    count: ids.length,
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
  return { before };
}

export async function bulkAddTag(ids: string[], tagId: string) {
  const ws = await requireRole("MEMBER");
  if (!ids.length) return { added: [] as string[] };
  const tag = await prisma.tag.findFirst({ where: { id: tagId, workspaceId: ws.workspaceId } });
  if (!tag) throw new Error("Tag not found");
  const existing = await prisma.tagOnTask.findMany({
    where: { tagId, taskId: { in: ids } },
    select: { taskId: true },
  });
  const have = new Set(existing.map((e) => e.taskId));
  const missing = ids.filter((id) => !have.has(id));
  if (missing.length) {
    await prisma.tagOnTask.createMany({
      data: missing.map((taskId) => ({ taskId, tagId })),
      skipDuplicates: true,
    });
  }
  await logActivity(ws.workspaceId, ws.userId, "bulk.tag", "task", ids.join(","), {
    tagId,
    count: missing.length,
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
  return { added: missing };
}

export async function bulkRemoveTag(ids: string[], tagId: string) {
  const ws = await requireRole("MEMBER");
  if (!ids.length) return;
  await prisma.tagOnTask.deleteMany({ where: { tagId, taskId: { in: ids } } });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function bulkShiftDays(ids: string[], days: number) {
  const ws = await requireRole("MEMBER");
  if (!ids.length || !days) return { before: [] as { id: string; startAt: string; endAt: string }[] };
  const rows = await prisma.task.findMany({
    where: { id: { in: ids }, workspaceId: ws.workspaceId },
    select: { id: true, startAt: true, endAt: true },
  });
  const ms = days * 86400_000;
  await prisma.$transaction(
    rows.map((r) =>
      prisma.task.update({
        where: { id: r.id },
        data: {
          startAt: new Date(r.startAt.getTime() + ms),
          endAt: new Date(r.endAt.getTime() + ms),
        },
      }),
    ),
  );
  await logActivity(ws.workspaceId, ws.userId, "bulk.shift", "task", ids.join(","), {
    days,
    count: ids.length,
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
  return {
    before: rows.map((r) => ({
      id: r.id,
      startAt: r.startAt.toISOString(),
      endAt: r.endAt.toISOString(),
    })),
  };
}

type TaskSnapshot = {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  status: string;
  color: string | null;
  parentId: string | null;
  storyPoints: number | null;
  complexity: string | null;
  priority: string | null;
  estimateHours: number | null;
  progress: number;
  planeIssueUrl: string | null;
  assignments: { personId: string; role: string; amount: number }[];
  tagIds: string[];
};

export async function bulkDelete(ids: string[]) {
  const ws = await requireRole("MEMBER");
  if (!ids.length) return { snapshots: [] as TaskSnapshot[] };
  const rows = await prisma.task.findMany({
    where: { id: { in: ids }, workspaceId: ws.workspaceId },
    include: {
      assignments: true,
      tags: true,
    },
  });
  const snapshots = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    startAt: r.startAt.toISOString(),
    endAt: r.endAt.toISOString(),
    status: r.status,
    color: r.color,
    parentId: r.parentId,
    storyPoints: r.storyPoints,
    complexity: r.complexity,
    priority: r.priority,
    estimateHours: r.estimateHours,
    progress: r.progress,
    planeIssueUrl: r.planeIssueUrl,
    assignments: r.assignments.map((a) => ({
      personId: a.personId,
      role: a.role,
      amount: a.amount,
    })),
    tagIds: r.tags.map((t) => t.tagId),
  }));
  await prisma.task.deleteMany({ where: { id: { in: ids }, workspaceId: ws.workspaceId } });
  await logActivity(ws.workspaceId, ws.userId, "bulk.delete", "task", ids.join(","), {
    count: ids.length,
  });
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
  return { snapshots };
}

// ---------------------------------------------------------------------------
// Undo helpers
// ---------------------------------------------------------------------------

export async function restoreTaskSnapshot(
  snap: {
    id?: string | null;
    title: string;
    description: string | null;
    startAt: string;
    endAt: string;
    status: string;
    color: string | null;
    parentId: string | null;
    storyPoints: number | null;
    complexity: string | null;
    priority: string | null;
    estimateHours: number | null;
    progress: number;
    planeIssueUrl: string | null;
    assignments: { personId: string; role: string; amount: number }[];
    tagIds: string[];
  },
) {
  const ws = await requireRole("MEMBER");
  await prisma.task.create({
    data: {
      id: snap.id ?? undefined,
      workspaceId: ws.workspaceId,
      title: snap.title,
      description: snap.description,
      startAt: new Date(snap.startAt),
      endAt: new Date(snap.endAt),
      status: snap.status,
      color: snap.color,
      parentId: snap.parentId,
      storyPoints: snap.storyPoints,
      complexity: snap.complexity,
      priority: snap.priority,
      estimateHours: snap.estimateHours,
      progress: snap.progress,
      planeIssueUrl: snap.planeIssueUrl,
      assignments: {
        create: snap.assignments.map((a) => ({
          personId: a.personId,
          role: a.role,
          amount: a.amount,
        })),
      },
      tags: { create: snap.tagIds.map((tagId) => ({ tagId })) },
    },
  });
  await logActivity(ws.workspaceId, ws.userId, "restore", "task", snap.id ?? "new");
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function restoreTaskDates(
  entries: { id: string; startAt: string; endAt: string }[],
) {
  const ws = await requireRole("MEMBER");
  await prisma.$transaction(
    entries.map((e) =>
      prisma.task.update({
        where: { id: e.id, workspaceId: ws.workspaceId } as never,
        data: { startAt: new Date(e.startAt), endAt: new Date(e.endAt) },
      }),
    ),
  );
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

export async function restoreTaskStatuses(entries: { id: string; status: string }[]) {
  const ws = await requireRole("MEMBER");
  await prisma.$transaction(
    entries.map((e) =>
      prisma.task.update({
        where: { id: e.id, workspaceId: ws.workspaceId } as never,
        data: { status: e.status },
      }),
    ),
  );
  revalidatePath("/"); await emitChange(ws.workspaceId, ws.userId);
}

// Fetch full task snapshot (used to build undo entries before destructive ops).
export async function getTaskSnapshot(id: string) {
  const ws = await requireWorkspace();
  const r = await prisma.task.findFirst({
    where: { id, workspaceId: ws.workspaceId },
    include: { assignments: true, tags: true },
  });
  if (!r) return null;
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    startAt: r.startAt.toISOString(),
    endAt: r.endAt.toISOString(),
    status: r.status,
    color: r.color,
    parentId: r.parentId,
    storyPoints: r.storyPoints,
    complexity: r.complexity,
    priority: r.priority,
    estimateHours: r.estimateHours,
    progress: r.progress,
    planeIssueUrl: r.planeIssueUrl,
    assignments: r.assignments.map((a) => ({
      personId: a.personId,
      role: a.role,
      amount: a.amount,
    })),
    tagIds: r.tags.map((t) => t.tagId),
  };
}

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

function csvEscape(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function exportTasksCsv(): Promise<string> {
  const ws = await requireWorkspace();
  const tasks = await prisma.task.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { startAt: "asc" },
    include: {
      assignments: { include: { person: true } },
      tags: { include: { tag: true } },
    },
  });
  const header = [
    "id",
    "title",
    "start",
    "end",
    "status",
    "priority",
    "points",
    "hours",
    "progress",
    "assignees",
    "tags",
  ];
  const lines = [header.join(",")];
  for (const t of tasks) {
    lines.push(
      [
        t.id,
        csvEscape(t.title),
        t.startAt.toISOString().slice(0, 10),
        t.endAt.toISOString().slice(0, 10),
        t.status,
        t.priority ?? "",
        t.storyPoints ?? "",
        t.estimateHours ?? "",
        t.progress,
        csvEscape(t.assignments.map((a) => a.person.name).join("; ")),
        csvEscape(t.tags.map((tg) => tg.tag.name).join("; ")),
      ].join(","),
    );
  }
  return lines.join("\n");
}

