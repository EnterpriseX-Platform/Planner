import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import "dotenv/config";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const d = (s: string) => new Date(s + "T00:00:00Z");

const PEOPLE = [
  "Ananda", "Dev Itel", "Wandee", "P'b", "Tawan", "Kanis", "Rawi",
  "Picanate", "เต้ย", "Nano", "Mintra", "Suphon", "Bundit",
  "Hint", "P'เขียด", "P'บี", "แอม", "ไอซ์", "พะแพง",
];

const TAGS: { name: string; kind?: string; color?: string; leadPersons?: string[] }[] = [
  { name: "PO แอม", kind: "lead", color: "#f472b6", leadPersons: ["แอม"] },
  { name: "PO ไอซ์", kind: "lead", color: "#60a5fa", leadPersons: ["ไอซ์"] },
  { name: "PO พะแพง", kind: "lead", color: "#a78bfa", leadPersons: ["พะแพง"] },
  { name: "PO P'บี", kind: "lead", color: "#34d399", leadPersons: ["P'บี"] },
  { name: "Pod Hint", kind: "lead", color: "#fb923c", leadPersons: ["Hint"] },
  { name: "Pod พี่เขียด", kind: "lead", color: "#facc15", leadPersons: ["P'เขียด"] },
  { name: "BPN03", kind: "project", color: "#0ea5e9" },
  { name: "BGA01", kind: "project", color: "#10b981" },
  { name: "BGA02", kind: "project", color: "#14b8a6" },
  { name: "BGA03", kind: "project", color: "#06b6d4" },
  { name: "BEC01", kind: "project", color: "#f59e0b" },
  { name: "Master Data", kind: "project", color: "#8b5cf6" },
  { name: "Agency Platform", kind: "project", color: "#ec4899" },
  { name: "FBD", kind: "project", color: "#ef4444" },
  { name: "DTS", kind: "project", color: "#22c55e" },
  { name: "STM", kind: "project", color: "#eab308" },
  { name: "BAP", kind: "project", color: "#3b82f6" },
  { name: "DEH", kind: "project", color: "#a855f7" },
  { name: "BCF", kind: "project", color: "#f43f5e" },
  { name: "SCB-UC", kind: "project", color: "#84cc16" },
  { name: "PWA", kind: "project", color: "#06b6d4" },
  { name: "OAP", kind: "project", color: "#64748b" },
  { name: "EPM-NEW", kind: "project", color: "#d946ef" },
  { name: "epayment03", kind: "project", color: "#0284c7" },
  { name: "FLP", kind: "project", color: "#f97316" },
  { name: "ออกเล่ม", kind: "project", color: "#7c3aed" },
  { name: "Consult", kind: "project", color: "#94a3b8" },
  { name: "Frontend", kind: "module", color: "#38bdf8" },
  { name: "Backend", kind: "module", color: "#22d3ee" },
  { name: "API", kind: "module", color: "#a3e635" },
  { name: "DB", kind: "module", color: "#fbbf24" },
];

type TaskSpec = {
  title: string;
  tags: string[];
  assigns: { person: string; role: string; amount: number }[];
  start: string;
  end: string;
  parent?: string;
};

const TASKS: TaskSpec[] = [
  { title: "BPN03", tags: ["BPN03", "PO แอม"], assigns: [{ person: "Ananda", role: "Developer", amount: 100 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "BGA01", tags: ["BGA01", "PO แอม"], assigns: [{ person: "Dev Itel", role: "Developer", amount: 50 }, { person: "Ananda", role: "Developer", amount: 50 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "BGA02", tags: ["BGA02", "PO แอม"], assigns: [{ person: "Dev Itel", role: "Developer", amount: 50 }, { person: "Ananda", role: "Developer", amount: 50 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "BGA03", tags: ["BGA03", "PO แอม"], assigns: [{ person: "Dev Itel", role: "Developer", amount: 50 }, { person: "Ananda", role: "Developer", amount: 50 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "BEC01", tags: ["BEC01", "PO แอม"], assigns: [{ person: "Wandee", role: "Developer", amount: 100 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "Consult (แอม)", tags: ["Consult", "PO แอม"], assigns: [{ person: "P'b", role: "Consultant", amount: 30 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "Master Data", tags: ["Master Data", "PO ไอซ์"], assigns: [{ person: "Tawan", role: "Developer", amount: 80 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "Agency Platform", tags: ["Agency Platform", "PO ไอซ์"], assigns: [{ person: "Kanis", role: "Developer", amount: 100 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "FBD", tags: ["FBD", "PO ไอซ์"], assigns: [{ person: "Rawi", role: "Developer", amount: 60 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "Consult (ไอซ์)", tags: ["Consult", "PO ไอซ์"], assigns: [{ person: "P'b", role: "Consultant", amount: 30 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "DTS", tags: ["DTS", "PO พะแพง"], assigns: [{ person: "Picanate", role: "Developer", amount: 100 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "STM", tags: ["STM", "PO พะแพง"], assigns: [{ person: "Dev Itel", role: "Developer", amount: 30 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "Consult (พะแพง)", tags: ["Consult", "PO พะแพง"], assigns: [{ person: "P'b", role: "Consultant", amount: 30 }], start: "2026-04-01", end: "2026-04-30" },
  { title: "BGA01 (SA)", tags: ["BGA01", "PO P'บี"], assigns: [], start: "2026-04-01", end: "2026-06-30" },
  { title: "ออกเล่ม", tags: ["ออกเล่ม", "PO P'บี"], assigns: [{ person: "เต้ย", role: "Developer", amount: 100 }], start: "2026-04-01", end: "2026-05-31" },
  { title: "BAP", tags: ["BAP", "Pod Hint"], assigns: [{ person: "Tawan", role: "Developer", amount: 20 }], start: "2026-04-01", end: "2026-06-30" },
  { title: "DEH", tags: ["DEH", "Pod Hint"], assigns: [{ person: "Rawi", role: "Developer", amount: 40 }], start: "2026-04-01", end: "2026-06-30" },
  { title: "BCF", tags: ["BCF", "Pod Hint"], assigns: [], start: "2026-04-01", end: "2026-06-30" },
  { title: "SCB-UC", tags: ["SCB-UC", "Pod พี่เขียด"], assigns: [], start: "2026-04-01", end: "2026-06-30" },
  { title: "PWA", tags: ["PWA"], assigns: [{ person: "Nano", role: "Developer", amount: 50 }, { person: "Mintra", role: "Developer", amount: 50 }, { person: "Suphon", role: "Developer", amount: 50 }], start: "2026-04-01", end: "2026-07-31" },
  { title: "OAP", tags: ["OAP"], assigns: [], start: "2026-04-01", end: "2026-06-30" },
  { title: "EPM-NEW", tags: ["EPM-NEW"], assigns: [], start: "2026-04-01", end: "2026-06-30" },
  { title: "epayment03", tags: ["epayment03"], assigns: [], start: "2026-04-01", end: "2026-06-30" },
  { title: "FLP", tags: ["FLP"], assigns: [{ person: "Bundit", role: "Developer", amount: 100 }], start: "2026-04-01", end: "2026-06-30" },
];

const SUBTASKS: TaskSpec[] = [
  { title: "BGA01 Frontend", parent: "BGA01", tags: ["BGA01", "Frontend"], assigns: [{ person: "Ananda", role: "Developer", amount: 50 }], start: "2026-04-01", end: "2026-04-15" },
  { title: "BGA01 Backend", parent: "BGA01", tags: ["BGA01", "Backend"], assigns: [{ person: "Dev Itel", role: "Developer", amount: 50 }], start: "2026-04-16", end: "2026-04-30" },
];

const PROJECTS: { name: string; modules: string[]; color?: string }[] = [
  { name: "BPN03", modules: [], color: "#0ea5e9" },
  { name: "BGA01", modules: ["Frontend", "Backend", "API"], color: "#10b981" },
  { name: "BGA02", modules: ["Frontend", "Backend"], color: "#14b8a6" },
  { name: "BGA03", modules: ["Frontend", "Backend"], color: "#06b6d4" },
  { name: "BEC01", modules: [], color: "#f59e0b" },
  { name: "Master Data", modules: ["Import", "Export"], color: "#8b5cf6" },
  { name: "Agency Platform", modules: ["Portal", "Admin"], color: "#ec4899" },
  { name: "FBD", modules: [], color: "#ef4444" },
  { name: "DTS", modules: [], color: "#22c55e" },
  { name: "STM", modules: [], color: "#eab308" },
  { name: "BAP", modules: [], color: "#3b82f6" },
  { name: "DEH", modules: [], color: "#a855f7" },
  { name: "BCF", modules: [], color: "#f43f5e" },
  { name: "SCB-UC", modules: [], color: "#84cc16" },
  { name: "PWA", modules: ["Mobile", "Web"], color: "#06b6d4" },
  { name: "OAP", modules: [], color: "#64748b" },
  { name: "EPM-NEW", modules: [], color: "#d946ef" },
  { name: "epayment03", modules: [], color: "#0284c7" },
  { name: "FLP", modules: [], color: "#f97316" },
  { name: "ออกเล่ม", modules: [], color: "#7c3aed" },
];

async function main() {
  // Wipe in dependency-safe order.
  await prisma.activityLog.deleteMany();
  await prisma.requestSkill.deleteMany();
  await prisma.request.deleteMany();
  await prisma.personSkill.deleteMany();
  await prisma.skill.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.tagOnTask.deleteMany();
  await prisma.tagLead.deleteMany();
  await prisma.task.deleteMany();
  await prisma.module.deleteMany();
  await prisma.project.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.timeOff.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.person.deleteMany();
  await prisma.team.deleteMany();
  await prisma.department.deleteMany();
  await prisma.workspaceMember.deleteMany();
  await prisma.workspace.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();

  // --- Default user + workspace ------------------------------------------
  const passwordHash = await bcrypt.hash("admin", 12);
  const user = await prisma.user.create({
    data: {
      email: "admin@planner.local",
      name: "Admin",
      passwordHash,
    },
  });

  const workspace = await prisma.workspace.create({
    data: { name: "Thai Dev", slug: "thai-dev" },
  });

  await prisma.workspaceMember.create({
    data: {
      workspaceId: workspace.id,
      userId: user.id,
      role: "OWNER",
    },
  });

  const wsId = workspace.id;

  // --- Org: Departments + Teams -----------------------------------------
  const deptEng = await prisma.department.create({
    data: { workspaceId: wsId, name: "Engineering", color: "#78D9E8" },
  });
  const deptDes = await prisma.department.create({
    data: { workspaceId: wsId, name: "Design & Product", color: "#D59AD3" },
  });

  const teamFE = await prisma.team.create({
    data: { workspaceId: wsId, name: "Frontend", departmentId: deptEng.id, color: "#78D9E8" },
  });
  const teamBE = await prisma.team.create({
    data: { workspaceId: wsId, name: "Backend", departmentId: deptEng.id, color: "#7EBE6E" },
  });
  const teamQA = await prisma.team.create({
    data: { workspaceId: wsId, name: "QA", departmentId: deptEng.id, color: "#E8C060" },
  });
  const teamDesign = await prisma.team.create({
    data: { workspaceId: wsId, name: "Design", departmentId: deptDes.id, color: "#D59AD3" },
  });

  // --- People (assigned to teams round-robin for demo) ------------------
  const peopleMap = new Map<string, string>();
  const peopleTeamIds = [teamFE.id, teamBE.id, teamFE.id, teamQA.id, teamDesign.id, teamBE.id];
  let pi = 0;
  for (const name of PEOPLE) {
    const teamId = peopleTeamIds[pi % peopleTeamIds.length];
    pi++;
    const p = await prisma.person.create({ data: { name, workspaceId: wsId, teamId } });
    peopleMap.set(name, p.id);
  }

  // --- Skills ------------------------------------------------------------
  const SKILLS = [
    { name: "React",      category: "frontend" },
    { name: "TypeScript", category: "frontend" },
    { name: "Next.js",    category: "frontend" },
    { name: "Node.js",    category: "backend" },
    { name: "PostgreSQL", category: "backend" },
    { name: "Figma",      category: "design" },
    { name: "QA Manual",  category: "qa" },
  ];
  const skillMap = new Map<string, string>();
  for (const s of SKILLS) {
    const row = await prisma.skill.create({
      data: { workspaceId: wsId, name: s.name, category: s.category },
    });
    skillMap.set(s.name, row.id);
  }
  // Give each person 2-3 random skills
  const personIds = [...peopleMap.values()];
  const skillIds = [...skillMap.values()];
  for (const personId of personIds) {
    const shuffled = [...skillIds].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2));
    for (const skillId of shuffled) {
      await prisma.personSkill.create({
        data: { personId, skillId, level: 2 + Math.floor(Math.random() * 4) },
      });
    }
  }

  // --- Tags --------------------------------------------------------------
  const tagMap = new Map<string, string>();
  for (const t of TAGS) {
    const row = await prisma.tag.create({
      data: {
        name: t.name,
        kind: t.kind,
        color: t.color,
        workspaceId: wsId,
        leads: t.leadPersons
          ? {
              create: t.leadPersons
                .map((n) => peopleMap.get(n))
                .filter((id): id is string => !!id)
                .map((personId) => ({ personId })),
            }
          : undefined,
      },
    });
    tagMap.set(t.name, row.id);
  }

  // --- Projects + Modules -----------------------------------------------
  const projectMap = new Map<string, string>();
  const moduleMap = new Map<string, string>();
  for (const p of PROJECTS) {
    const proj = await prisma.project.create({
      data: {
        name: p.name,
        color: p.color,
        workspaceId: wsId,
        modules: { create: p.modules.map((m) => ({ name: m })) },
      },
      include: { modules: true },
    });
    projectMap.set(p.name, proj.id);
    for (const m of proj.modules) moduleMap.set(`${p.name}::${m.name}`, m.id);
  }

  // --- Tasks -------------------------------------------------------------
  const titleToId = new Map<string, string>();
  for (const t of TASKS) {
    const projectTagName = t.tags.find((n) => projectMap.has(n));
    const projectId = projectTagName ? projectMap.get(projectTagName) : undefined;
    const row = await prisma.task.create({
      data: {
        title: t.title,
        startAt: d(t.start),
        endAt: d(t.end),
        projectId: projectId ?? null,
        workspaceId: wsId,
        assignments: {
          create: t.assigns.map((a) => ({
            personId: peopleMap.get(a.person)!,
            role: a.role,
            amount: a.amount,
          })),
        },
        tags: { create: t.tags.map((name) => ({ tagId: tagMap.get(name)! })) },
      },
    });
    titleToId.set(t.title, row.id);
  }

  for (const t of SUBTASKS) {
    await prisma.task.create({
      data: {
        title: t.title,
        parentId: t.parent ? titleToId.get(t.parent) : null,
        startAt: d(t.start),
        endAt: d(t.end),
        workspaceId: wsId,
        assignments: {
          create: t.assigns.map((a) => ({
            personId: peopleMap.get(a.person)!,
            role: a.role,
            amount: a.amount,
          })),
        },
        tags: { create: t.tags.map((name) => ({ tagId: tagMap.get(name)! })) },
      },
    });
  }

  // --- Requests (demand queue) ------------------------------------------
  const projectIds = [...projectMap.values()];
  const REQUESTS = [
    {
      title: "FE dev for ACME v2 rebuild",
      role: "Frontend Dev", count: 1, allocationPct: 50,
      offsetStart: 7,  offsetEnd: 28,
      priority: "HIGH" as const, status: "PENDING" as const,
      skills: ["React", "TypeScript"],
    },
    {
      title: "Backend API for epay3",
      role: "Backend Dev", count: 1, allocationPct: 75,
      offsetStart: 3,  offsetEnd: 21,
      priority: "MED" as const, status: "PENDING" as const,
      skills: ["Node.js", "PostgreSQL"],
    },
    {
      title: "Design refresh for OAP",
      role: "Product Designer", count: 1, allocationPct: 40,
      offsetStart: 0,  offsetEnd: 14,
      priority: "MED" as const, status: "PENDING" as const,
      skills: ["Figma"],
    },
    {
      title: "QA regression sweep",
      role: "QA Engineer", count: 2, allocationPct: 100,
      offsetStart: 14, offsetEnd: 21,
      priority: "LOW" as const, status: "PENDING" as const,
      skills: ["QA Manual"],
    },
  ];
  for (let i = 0; i < REQUESTS.length; i++) {
    const r = REQUESTS[i];
    const start = new Date();
    start.setDate(start.getDate() + r.offsetStart);
    const end = new Date();
    end.setDate(end.getDate() + r.offsetEnd);
    await prisma.request.create({
      data: {
        workspaceId: wsId,
        projectId: projectIds[i % projectIds.length] ?? null,
        title: r.title,
        role: r.role,
        count: r.count,
        allocationPct: r.allocationPct,
        startAt: start,
        endAt: end,
        flexDays: 7,
        priority: r.priority,
        status: r.status,
        skills: {
          create: r.skills
            .map((s) => skillMap.get(s))
            .filter((id): id is string => !!id)
            .map((skillId) => ({ skillId, minLevel: 2 })),
        },
      },
    });
  }

  console.log(
    `Seeded ${PEOPLE.length} people, ${TAGS.length} tags, ${PROJECTS.length} projects, ${
      TASKS.length + SUBTASKS.length
    } tasks, ${REQUESTS.length} requests, ${SKILLS.length} skills, 4 teams.`,
  );
  console.log("");
  console.log("── Login ──────────────────────────────────────");
  console.log(`  email:    admin@planner.local`);
  console.log(`  password: admin`);
  console.log(`  workspace: Thai Dev (${workspace.slug})`);
  console.log("───────────────────────────────────────────────");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
