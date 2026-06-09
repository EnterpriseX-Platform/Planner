import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/workspace";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQ = false;
        }
      } else {
        field += c;
      }
    } else {
      if (c === '"') inQ = true;
      else if (c === ",") {
        cur.push(field);
        field = "";
      } else if (c === "\n") {
        cur.push(field);
        rows.push(cur);
        cur = [];
        field = "";
      } else if (c === "\r") {
        // skip
      } else {
        field += c;
      }
    }
  }
  if (field.length || cur.length) {
    cur.push(field);
    rows.push(cur);
  }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

export async function POST(req: Request) {
  const ws = await requireRole("MEMBER");
  const form = await req.formData();
  const file = form.get("file");
  if (!file || !(file instanceof File)) {
    return Response.json({ error: "No file" }, { status: 400 });
  }
  const text = await file.text();
  const rows = parseCsv(text);
  if (rows.length < 2) return Response.json({ error: "Empty CSV" }, { status: 400 });

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);

  const iTitle = idx("title");
  const iDesc = idx("description");
  const iStart = idx("start");
  const iEnd = idx("end");
  const iStatus = idx("status");
  const iPriority = idx("priority");
  const iPts = idx("storypoints") >= 0 ? idx("storypoints") : idx("points");
  const iComplexity = idx("complexity");
  const iHours = idx("estimatehours") >= 0 ? idx("estimatehours") : idx("hours");
  const iProgress = idx("progress");
  const iAssignees = idx("assignees");
  const iTags = idx("tags");

  if (iTitle < 0 || iStart < 0 || iEnd < 0) {
    return Response.json({ error: "title, start, end required" }, { status: 400 });
  }

  // Preload existing people and tags
  const people = await prisma.person.findMany({ where: { workspaceId: ws.workspaceId } });
  const personByName = new Map(people.map((p) => [p.name.toLowerCase(), p]));
  const tags = await prisma.tag.findMany({ where: { workspaceId: ws.workspaceId } });
  const tagByName = new Map(tags.map((t) => [t.name.toLowerCase(), t]));

  let created = 0;
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const title = (row[iTitle] ?? "").trim();
    if (!title) continue;
    const start = new Date((row[iStart] ?? "").trim());
    const end = new Date((row[iEnd] ?? "").trim());
    if (isNaN(start.getTime()) || isNaN(end.getTime())) continue;

    // Assignees: "name:role:amount|name:role:amount"  OR  "name; name"
    const assignmentsData: { personId: string; role: string; amount: number }[] = [];
    if (iAssignees >= 0) {
      const raw = (row[iAssignees] ?? "").trim();
      if (raw) {
        const entries = raw.includes("|") ? raw.split("|") : raw.split(";");
        for (const e of entries) {
          const parts = e.split(":").map((s) => s.trim());
          const name = parts[0];
          if (!name) continue;
          const role = parts[1] || "Developer";
          const amount = Number(parts[2]) || Math.floor(100 / entries.length);
          let person = personByName.get(name.toLowerCase());
          if (!person) {
            person = await prisma.person.create({
              data: { workspaceId: ws.workspaceId, name },
            });
            personByName.set(person.name.toLowerCase(), person);
          }
          assignmentsData.push({ personId: person.id, role, amount });
        }
      }
    }

    const tagIds: string[] = [];
    if (iTags >= 0) {
      const raw = (row[iTags] ?? "").trim();
      if (raw) {
        const names = raw.includes("|") ? raw.split("|") : raw.split(";");
        for (const n of names.map((x) => x.trim()).filter(Boolean)) {
          let tag = tagByName.get(n.toLowerCase());
          if (!tag) {
            tag = await prisma.tag.create({
              data: { workspaceId: ws.workspaceId, name: n },
            });
            tagByName.set(tag.name.toLowerCase(), tag);
          }
          tagIds.push(tag.id);
        }
      }
    }

    await prisma.task.create({
      data: {
        workspaceId: ws.workspaceId,
        title,
        description: iDesc >= 0 ? (row[iDesc] || null) : null,
        startAt: start,
        endAt: end,
        status: iStatus >= 0 ? (row[iStatus] || "TODO") : "TODO",
        priority: iPriority >= 0 ? (row[iPriority] || null) : null,
        storyPoints: iPts >= 0 && row[iPts] ? Number(row[iPts]) || null : null,
        complexity: iComplexity >= 0 ? (row[iComplexity] || null) : null,
        estimateHours: iHours >= 0 && row[iHours] ? Number(row[iHours]) || null : null,
        progress: iProgress >= 0 && row[iProgress] ? Math.max(0, Math.min(100, Number(row[iProgress]))) : 0,
        assignments: { create: assignmentsData },
        tags: { create: tagIds.map((tagId) => ({ tagId })) },
      },
    });
    created++;
  }

  await logActivity(ws.workspaceId, ws.userId, "import", "task", "csv", { created });
  return Response.json({ created });
}
