import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function icsEscape(s: string): string {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function formatDate(d: Date): string {
  // VALUE=DATE format: YYYYMMDD
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

function formatDateTimeUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const da = String(d.getUTCDate()).padStart(2, "0");
  const h = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  const s = String(d.getUTCSeconds()).padStart(2, "0");
  return `${y}${mo}${da}T${h}${mi}${s}Z`;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token: rawToken } = await params;
  // Allow trailing ".ics"
  const token = rawToken.replace(/\.ics$/, "");

  const link = await prisma.shareLink.findUnique({ where: { token } });
  if (!link) return new Response("Not found", { status: 404 });
  if (link.expiresAt && link.expiresAt.getTime() < Date.now())
    return new Response("Expired", { status: 410 });

  const scope = (link.scope as { personId?: string; tagId?: string; kind?: string } | null) ?? null;
  const where: Record<string, unknown> = { workspaceId: link.workspaceId };
  if (scope?.tagId) where.tags = { some: { tagId: scope.tagId } };
  if (scope?.personId) where.assignments = { some: { personId: scope.personId } };

  const tasks = await prisma.task.findMany({
    where,
    orderBy: { startAt: "asc" },
    include: {
      assignments: { include: { person: true } },
    },
  });

  const now = new Date();
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape("Planner")}`,
  ];
  for (const t of tasks) {
    const start = new Date(t.startAt);
    const end = new Date(t.endAt);
    // All-day event: DTEND is exclusive so add 1 day
    const endExclusive = new Date(end.getTime() + 86400_000);
    const people = t.assignments.map((a) => a.person.name).join(", ");
    lines.push(
      "BEGIN:VEVENT",
      `UID:task-${t.id}@planner`,
      `DTSTAMP:${formatDateTimeUtc(now)}`,
      `DTSTART;VALUE=DATE:${formatDate(start)}`,
      `DTEND;VALUE=DATE:${formatDate(endExclusive)}`,
      `SUMMARY:${icsEscape(t.title)}`,
      `DESCRIPTION:${icsEscape(
        [t.description ?? "", people ? `Assigned: ${people}` : "", `Status: ${t.status}`]
          .filter(Boolean)
          .join("\n"),
      )}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="planner-${token}.ics"`,
    },
  });
}
