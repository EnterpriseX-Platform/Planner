"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireWorkspace, requireRole } from "@/lib/workspace";
import { publish } from "@/lib/events";

async function emitChange(type: string) {
  try {
    const ws = await requireWorkspace();
    publish(ws.workspaceId, { type, actorUserId: ws.userId });
  } catch {}
}

// ---------------------------------------------------------------------------
// Org hierarchy reads
// ---------------------------------------------------------------------------

export async function listDepartments() {
  const ws = await requireWorkspace();
  return prisma.department.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { name: "asc" },
    include: { teams: { orderBy: { name: "asc" } } },
  });
}

export async function listTeams() {
  const ws = await requireWorkspace();
  return prisma.team.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { name: "asc" },
    include: { department: true },
  });
}

export async function listSkills() {
  const ws = await requireWorkspace();
  return prisma.skill.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

// ---------------------------------------------------------------------------
// Request (demand) reads / writes
// ---------------------------------------------------------------------------

export type RequestDTO = {
  id: string;
  title: string;
  role: string;
  count: number;
  allocationPct: number;
  startAt: string;
  endAt: string;
  flexDays: number;
  priority: "LOW" | "MED" | "HIGH" | "URGENT";
  status: "PENDING" | "APPROVED" | "PARTIAL" | "REJECTED" | "CANCELLED";
  note: string | null;
  projectId: string | null;
  projectName: string | null;
  preferredPersonId: string | null;
  preferredPersonName: string | null;
  requestedByPersonId: string | null;
  skills: { id: string; name: string; minLevel: number }[];
  createdAt: string;
};

export async function listRequests(opts?: {
  statuses?: ("PENDING" | "APPROVED" | "PARTIAL" | "REJECTED" | "CANCELLED")[];
}): Promise<RequestDTO[]> {
  const ws = await requireWorkspace();
  const rows = await prisma.request.findMany({
    where: {
      workspaceId: ws.workspaceId,
      ...(opts?.statuses ? { status: { in: opts.statuses } } : {}),
    },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    include: {
      project: { select: { id: true, name: true } },
      preferredPerson: { select: { id: true, name: true } },
      skills: { include: { skill: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    role: r.role,
    count: r.count,
    allocationPct: r.allocationPct,
    startAt: r.startAt.toISOString(),
    endAt: r.endAt.toISOString(),
    flexDays: r.flexDays,
    priority: r.priority,
    status: r.status,
    note: r.note,
    projectId: r.projectId,
    projectName: r.project?.name ?? null,
    preferredPersonId: r.preferredPersonId,
    preferredPersonName: r.preferredPerson?.name ?? null,
    requestedByPersonId: r.requestedByPersonId,
    skills: r.skills.map((s) => ({
      id: s.skill.id,
      name: s.skill.name,
      minLevel: s.minLevel,
    })),
    createdAt: r.createdAt.toISOString(),
  }));
}

export type RequestCreateInput = {
  title: string;
  role: string;
  count?: number;
  allocationPct: number;
  startAt: string;
  endAt: string;
  flexDays?: number;
  priority?: "LOW" | "MED" | "HIGH" | "URGENT";
  note?: string;
  projectId?: string | null;
  preferredPersonId?: string | null;
  skillIds?: string[];
};

export async function createRequest(input: RequestCreateInput) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MEMBER");
  const created = await prisma.request.create({
    data: {
      workspaceId: ws.workspaceId,
      title: input.title,
      role: input.role,
      count: input.count ?? 1,
      allocationPct: input.allocationPct,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      flexDays: input.flexDays ?? 0,
      priority: input.priority ?? "MED",
      status: "PENDING",
      note: input.note ?? null,
      projectId: input.projectId ?? null,
      preferredPersonId: input.preferredPersonId ?? null,
      skills: input.skillIds?.length
        ? {
            create: input.skillIds.map((skillId) => ({ skillId, minLevel: 2 })),
          }
        : undefined,
    },
  });
  revalidatePath("/", "layout"); await emitChange("org.change");
  return created.id;
}

export async function updateRequestStatus(
  id: string,
  status: "PENDING" | "APPROVED" | "PARTIAL" | "REJECTED" | "CANCELLED",
) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.request.update({
    where: { id },
    data: { status },
  });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

export async function deleteRequest(id: string) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  const req = await prisma.request.findFirst({
    where: { id, workspaceId: ws.workspaceId },
  });
  if (!req) return;
  await prisma.request.delete({ where: { id } });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

// ---------------------------------------------------------------------------
// Approve request → spawn a Task+Assignment (this is the drag-drop target)
// ---------------------------------------------------------------------------

export type ApproveRequestInput = {
  requestId: string;
  personId: string;
  startAt: string; // allow rescheduling on approval
  endAt: string;
  allocationPct?: number; // default to request allocationPct
};

export async function approveRequestToAssignment(input: ApproveRequestInput) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  const req = await prisma.request.findFirst({
    where: { id: input.requestId, workspaceId: ws.workspaceId },
    include: { project: true },
  });
  if (!req) throw new Error("request not found");

  const task = await prisma.task.create({
    data: {
      workspaceId: ws.workspaceId,
      title: req.title,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      status: "TODO",
      projectId: req.projectId ?? undefined,
      description: req.note ?? undefined,
      priority: req.priority,
      assignments: {
        create: {
          personId: input.personId,
          role: req.role,
          amount: input.allocationPct ?? req.allocationPct,
        },
      },
    },
  });

  await prisma.request.update({
    where: { id: req.id },
    data: { status: "APPROVED" },
  });

  revalidatePath("/", "layout"); await emitChange("org.change");
  return task.id;
}

// ---------------------------------------------------------------------------
// Skill CRUD (minimal)
// ---------------------------------------------------------------------------

export async function upsertSkill(name: string, category?: string) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  const row = await prisma.skill.upsert({
    where: { workspaceId_name: { workspaceId: ws.workspaceId, name } },
    update: { category: category ?? undefined },
    create: { workspaceId: ws.workspaceId, name, category: category ?? null },
  });
  revalidatePath("/", "layout"); await emitChange("org.change");
  return row.id;
}

export async function deleteSkill(id: string) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.skill.delete({ where: { id, workspaceId: ws.workspaceId } });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

// ---------------------------------------------------------------------------
// Team / Department CRUD
// ---------------------------------------------------------------------------

export async function createDepartment(name: string, color?: string | null) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  const row = await prisma.department.create({
    data: { workspaceId: ws.workspaceId, name, color: color ?? null },
  });
  revalidatePath("/", "layout"); await emitChange("org.change");
  return row.id;
}

export async function updateDepartment(id: string, data: { name?: string; color?: string | null }) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.department.update({
    where: { id, workspaceId: ws.workspaceId },
    data,
  });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

export async function deleteDepartment(id: string) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.department.delete({ where: { id, workspaceId: ws.workspaceId } });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

export async function createTeam(name: string, departmentId: string, color?: string | null) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  const row = await prisma.team.create({
    data: { workspaceId: ws.workspaceId, name, departmentId, color: color ?? null },
  });
  revalidatePath("/", "layout"); await emitChange("org.change");
  return row.id;
}

export async function updateTeam(id: string, data: { name?: string; color?: string | null; departmentId?: string }) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.team.update({ where: { id, workspaceId: ws.workspaceId }, data });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

export async function deleteTeam(id: string) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.team.delete({ where: { id, workspaceId: ws.workspaceId } });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

export async function setPersonTeam(personId: string, teamId: string | null) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.person.update({
    where: { id: personId, workspaceId: ws.workspaceId },
    data: { teamId },
  });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

export async function setPersonSkills(personId: string, skillIds: string[]) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.$transaction([
    prisma.personSkill.deleteMany({ where: { personId } }),
    ...(skillIds.length
      ? [
          prisma.personSkill.createMany({
            data: skillIds.map((skillId) => ({ personId, skillId, level: 3 })),
          }),
        ]
      : []),
  ]);
  revalidatePath("/", "layout"); await emitChange("org.change");
}

export async function setProjectOwner(projectId: string, ownerId: string | null) {
  const ws = await requireWorkspace();
  requireRole(ws.role, "MANAGER");
  await prisma.project.update({
    where: { id: projectId, workspaceId: ws.workspaceId },
    data: { ownerId },
  });
  revalidatePath("/", "layout"); await emitChange("org.change");
}

// Extend listRequests/options helpers —
export async function listPeopleWithDetail() {
  const ws = await requireWorkspace();
  const rows = await prisma.person.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { name: "asc" },
    include: {
      team: { include: { department: true } },
      personSkills: { include: { skill: true } },
    },
  });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    teamId: p.teamId,
    teamName: p.team?.name ?? null,
    departmentName: p.team?.department.name ?? null,
    skills: p.personSkills.map((ps) => ({ id: ps.skill.id, name: ps.skill.name, level: ps.level })),
  }));
}
