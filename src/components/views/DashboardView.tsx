"use client";
import { useMemo } from "react";
import {
  addWeeks, startOfWeek, endOfWeek, differenceInCalendarDays, format, formatDistanceToNow,
} from "date-fns";
import type { PersonDTO, ProjectDTO, TaskDTO } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Avatar } from "@/components/ui/Avatar";

type ActivityItem = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: string;
  actorUserId?: string;
  diff?: unknown | null;
  createdAt: string;
};

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  projects: ProjectDTO[];
  activity: ActivityItem[];
};

function Card({
  className = "",
  children,
  onClick,
  prompt,
}: {
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  prompt?: string;
}) {
  return (
    <div
      onClick={onClick}
      className={[
        "relative border hairline bg-paper-deep p-4 transition font-mono",
        onClick ? "cursor-pointer hover:border-[var(--color-accent)]" : "",
        className,
      ].join(" ")}
    >
      {prompt && (
        <div className="absolute -top-[10px] left-3 px-1 bg-paper text-[10px] text-muted tracking-[0.12em] uppercase">
          <span className="text-accent">//</span> {prompt}
        </div>
      )}
      {children}
    </div>
  );
}

function BigNumber({
  value, unit, tone = "ink",
}: {
  value: string | number;
  unit?: string;
  tone?: "ink" | "accent" | "warn" | "danger" | "ok";
}) {
  const toneClass = {
    ink: "text-ink",
    accent: "text-accent",
    warn: "text-[var(--color-warn)]",
    danger: "text-[var(--color-danger)]",
    ok: "text-[var(--color-ok)]",
  }[tone];
  return (
    <div className="flex items-baseline gap-2">
      <div
        className={`numeric font-semibold leading-none ${toneClass}`}
        style={{ fontSize: 44, letterSpacing: "-0.04em" }}
      >
        {value}
      </div>
      {unit && <div className="text-[11px] text-muted lowercase tracking-wider">{unit}</div>}
    </div>
  );
}

function AsciiBar({ pct, tone = "accent", width = 14 }: { pct: number; tone?: "accent" | "warn" | "danger" | "ok"; width?: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const filled = Math.round((clamped / 100) * width);
  const empty = width - filled;
  return (
    <span className={`ascii-bar ${tone === "accent" ? "" : tone}`}>
      <i>{"█".repeat(filled)}</i>
      <span>{"░".repeat(empty)}</span>
    </span>
  );
}

// === Workload ===============================================================
function weekLoadForPerson(tasks: TaskDTO[], personId: string, weekStart: Date, weekEnd: Date) {
  let total = 0;
  for (const t of tasks) {
    const ts = new Date(t.startAt);
    const te = new Date(t.endAt);
    if (te < weekStart || ts > weekEnd) continue;
    const overlapStart = ts > weekStart ? ts : weekStart;
    const overlapEnd = te < weekEnd ? te : weekEnd;
    const days = Math.max(1, differenceInCalendarDays(overlapEnd, overlapStart) + 1);
    const fraction = days / 7;
    for (const a of t.assignments) {
      if (a.personId !== personId) continue;
      total += a.amount * fraction;
    }
  }
  return total;
}

export function DashboardView({ tasks, people, projects, activity }: Props) {
  const setActiveView = useStore((s) => s.setActiveView);
  const anchor = useStore((s) => s.anchor);

  const totalTasks = tasks.length;
  const activePeople = people.length;

  const now = new Date(anchor);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

  const loadsThisWeek = people.map((p) => ({
    person: p,
    pct: weekLoadForPerson(tasks, p.id, weekStart, weekEnd),
  }));
  const overAllocated = loadsThisWeek.filter((l) => l.pct > 100).length;
  const avgLoad =
    loadsThisWeek.length === 0
      ? 0
      : Math.round(loadsThisWeek.reduce((s, l) => s + l.pct, 0) / loadsThisWeek.length);

  const trend = useMemo(() => {
    const weeks: { label: string; total: number; weekOf: string }[] = [];
    for (let i = 0; i < 12; i++) {
      const wStart = startOfWeek(addWeeks(now, i), { weekStartsOn: 1 });
      const wEnd = endOfWeek(wStart, { weekStartsOn: 1 });
      let sum = 0;
      for (const p of people) sum += weekLoadForPerson(tasks, p.id, wStart, wEnd);
      const avg = people.length === 0 ? 0 : sum / people.length;
      weeks.push({
        label: format(wStart, "MMM d"),
        total: Math.round(avg),
        weekOf: format(wStart, "MMM d"),
      });
    }
    return weeks;
  }, [tasks, people, now]);

  const todo = tasks.filter((t) => t.status === "TODO").length;
  const doing = tasks.filter((t) => t.status === "DOING").length;
  const done = tasks.filter((t) => t.status === "DONE").length;
  const statusTotal = Math.max(1, todo + doing + done);

  const topOverloaded = [...loadsThisWeek].sort((a, b) => b.pct - a.pct).slice(0, 5);

  const projectsAtRisk = projects.filter((p) => {
    const tasksInProj = tasks.filter((t) => t.tags.some((tg) => tg.tag.name === p.name));
    if (tasksInProj.length === 0) return true;
    return !tasksInProj.some((t) => t.assignments.length > 0);
  });

  const maxTrend = Math.max(100, ...trend.map((t) => t.total));

  const runningHost = `~/planner/week-of-${format(weekStart, "MMM-dd").toLowerCase()}`;

  return (
    <div className="h-full overflow-y-auto canvas-bg relative">
      {/* TTY header line */}
      <div className="border-b hairline px-5 py-2.5 bg-paper-deep/60 flex items-center gap-3 text-[11.5px]">
        <span className="text-accent font-semibold">$</span>
        <span className="text-ink-soft">planner --status</span>
        <span className="text-muted-soft">·</span>
        <span className="text-muted">{runningHost}</span>
        <span className="ml-auto text-[10px] text-muted tracking-[0.14em] uppercase">
          <span className="text-green">●</span> sync ok · last {formatDistanceToNow(new Date(), { addSuffix: false })} ago
        </span>
      </div>

      {/* Headline */}
      <div className="px-5 pt-6 pb-5 slide-up">
        <div className="text-[10.5px] tracking-[0.2em] text-muted uppercase mb-1.5">
          &gt;&gt; overview · week {format(weekStart, "ww")} / {format(weekStart, "yyyy")}
        </div>
        <h1 className="text-[26px] font-bold text-ink leading-none" style={{ letterSpacing: "-0.02em" }}>
          week of <span className="text-accent">{format(weekStart, "MMM dd").toLowerCase()}</span>
          <span className="text-accent caret"></span>
        </h1>
      </div>

      <div className="px-5 pb-8 space-y-5">
        {/* TOP ROW: chart + 2 side KPIs */}
        <div className="grid grid-cols-12 gap-4">
          <Card prompt="load.trend(+12w)" className="col-span-12 lg:col-span-8">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] text-muted">avg team · % capacity</span>
              <span className="text-[10.5px] text-muted-soft">[ .w .w .w … ]</span>
            </div>
            <TrendChart data={trend} maxVal={maxTrend} />
          </Card>

          <div className="col-span-12 lg:col-span-4 grid grid-rows-2 gap-4">
            <Card prompt="over.allocated" onClick={() => setActiveView("workload")}>
              <BigNumber
                value={String(overAllocated).padStart(2, "0")}
                unit={overAllocated === 1 ? "teammate" : "teammates"}
                tone={overAllocated > 0 ? "danger" : "ok"}
              />
              <div className="mt-2 text-[11px] text-muted">
                {overAllocated > 0
                  ? <>&gt; {overAllocated} above 100% this week</>
                  : <>&gt; all within capacity</>}
              </div>
            </Card>

            <Card prompt="avg.load" onClick={() => setActiveView("workload")}>
              <BigNumber
                value={`${avgLoad}%`}
                tone={avgLoad > 100 ? "danger" : avgLoad > 80 ? "warn" : "accent"}
              />
              <div className="mt-2 flex items-center gap-2">
                <AsciiBar
                  pct={avgLoad}
                  width={18}
                  tone={avgLoad > 100 ? "danger" : avgLoad > 80 ? "warn" : "accent"}
                />
                <span className="text-[10.5px] text-muted">{Math.round(avgLoad)}/100</span>
              </div>
            </Card>
          </div>
        </div>

        {/* MID ROW: counts + status + people */}
        <div className="grid grid-cols-12 gap-4">
          <Card prompt="tasks.total" className="col-span-6 lg:col-span-3" onClick={() => setActiveView("list")}>
            <BigNumber value={String(totalTasks).padStart(3, "0")} unit="items" />
            <div className="mt-2 text-[11px] text-muted flex flex-col gap-0.5 font-mono">
              <span><span className="text-muted-soft">·</span> {String(todo).padStart(3," ")} <span className="text-muted-soft">todo</span></span>
              <span><span className="text-accent">·</span> {String(doing).padStart(3," ")} <span className="text-muted-soft">doing</span></span>
              <span><span className="text-green">·</span> {String(done).padStart(3," ")} <span className="text-muted-soft">done</span></span>
            </div>
          </Card>

          <Card prompt="people.active" className="col-span-6 lg:col-span-3" onClick={() => setActiveView("workload")}>
            <BigNumber value={String(activePeople).padStart(3, "0")} unit="seats" />
            <div className="mt-2 flex flex-wrap gap-1">
              {people.slice(0, 10).map((p) => (
                <Avatar key={p.id} name={p.name} color={p.color} size={18} />
              ))}
              {people.length > 10 && (
                <div className="h-[18px] px-1 bg-paper text-[9.5px] text-muted border hairline flex items-center mono">
                  +{people.length - 10}
                </div>
              )}
            </div>
          </Card>

          <Card prompt="tasks.by_status" className="col-span-12 lg:col-span-6">
            <div className="space-y-2.5 mt-1">
              <StatusRow label="TODO"  count={todo}  total={statusTotal} tone="muted" />
              <StatusRow label="DOING" count={doing} total={statusTotal} tone="accent" />
              <StatusRow label="DONE"  count={done}  total={statusTotal} tone="ok" />
            </div>
          </Card>
        </div>

        {/* BOTTOM ROW: top load · projects at risk · activity */}
        <div className="grid grid-cols-12 gap-4">
          <Card prompt="top.load(this_week)" className="col-span-12 lg:col-span-4" onClick={() => setActiveView("workload")}>
            {topOverloaded.length === 0 ? (
              <div className="text-[12px] text-muted">~ no people ~</div>
            ) : (
              <ul className="space-y-1 mt-1 font-mono">
                {topOverloaded.map((l, i) => {
                  const tone: "warn" | "danger" | "accent" =
                    l.pct > 100 ? "danger" : l.pct > 80 ? "warn" : "accent";
                  const color =
                    tone === "danger" ? "text-[var(--color-danger)]"
                    : tone === "warn" ? "text-[var(--color-warn)]"
                    : "text-accent";
                  return (
                    <li key={l.person.id} className="flex items-center gap-2 text-[12px]">
                      <span className="w-4 text-muted-soft">{String(i + 1).padStart(2, "0")}</span>
                      <Avatar name={l.person.name} color={l.person.color} size={18} />
                      <span className="flex-1 truncate text-ink">{l.person.name}</span>
                      <AsciiBar pct={l.pct} width={8} tone={tone} />
                      <span className={`w-10 text-right text-[11px] ${color}`}>
                        {Math.round(l.pct)}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card prompt="projects.at_risk" className="col-span-12 lg:col-span-4" onClick={() => setActiveView("list")}>
            {projectsAtRisk.length === 0 ? (
              <div className="text-[12px] text-muted">~ none ~</div>
            ) : (
              <ul className="space-y-1 mt-1 font-mono">
                {projectsAtRisk.slice(0, 8).map((p) => (
                  <li key={p.id} className="text-[12px] flex items-center gap-2">
                    <span className="text-[var(--color-danger)]">!</span>
                    <span
                      className="inline-block h-2 w-2 shrink-0"
                      style={{ background: p.color || "var(--color-muted)" }}
                    />
                    <span className="truncate flex-1 text-ink">{p.name}</span>
                    <span className="text-[10px] text-muted tracking-[0.08em] uppercase">unassigned</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card prompt="activity.log(tail=6)" className="col-span-12 lg:col-span-4" onClick={() => setActiveView("activity")}>
            {activity.length === 0 ? (
              <div className="text-[12px] text-muted">~ quiet ~</div>
            ) : (
              <ul className="space-y-0.5 mt-1 font-mono text-[11.5px]">
                {activity.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex items-baseline gap-1.5">
                    <span className="text-muted-soft">&gt;</span>
                    <span className="text-accent">{a.actor}</span>
                    <span className="text-muted truncate flex-1">
                      {describeActivity(a.action, a.entityType, a.diff)}
                    </span>
                    <span className="text-[10px] text-muted-soft shrink-0">
                      {formatDistanceToNow(new Date(a.createdAt), { addSuffix: false })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function TrendChart({ data, maxVal }: { data: { label: string; total: number }[]; maxVal: number }) {
  const W = 640, H = 220, padL = 28, padR = 8, padT = 20, padB = 28;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const barW = (chartW / data.length) * 0.7;
  const step = chartW / data.length;

  // y gridlines
  const grids = [0, 25, 50, 75, 100];

  // polyline path for trend line
  const line = data
    .map((d, i) => {
      const x = padL + step * i + step / 2;
      const y = padT + chartH - (Math.min(d.total, maxVal) / maxVal) * chartH;
      return `${i === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[220px]" preserveAspectRatio="none">
      {/* gridlines */}
      {grids.map((g) => {
        const y = padT + chartH - (g / maxVal) * chartH;
        return (
          <g key={g}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="var(--color-rule-soft)" strokeDasharray={g === 100 ? "0" : "2 3"} />
            <text x={padL - 6} y={y + 3} fontSize={9} fill="var(--color-muted)" textAnchor="end" className="mono">
              {g}%
            </text>
          </g>
        );
      })}

      {/* bars */}
      {data.map((d, i) => {
        const x = padL + step * i + (step - barW) / 2;
        const h = (Math.min(d.total, maxVal) / maxVal) * chartH;
        const y = padT + chartH - h;
        const over = d.total > 100;
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(h, 2)}
              rx={0}
              fill={over ? "var(--color-warn)" : "var(--color-accent)"}
              opacity={0.18}
            />
            <rect
              x={x}
              y={y}
              width={barW}
              height={2}
              rx={0}
              fill={over ? "var(--color-warn)" : "var(--color-accent)"}
            />
            <text
              x={x + barW / 2}
              y={H - 14}
              fontSize={9.5}
              fill="var(--color-muted)"
              textAnchor="middle"
            >
              {d.label}
            </text>
            <text
              x={x + barW / 2}
              y={y - 4}
              fontSize={9}
              fill={over ? "var(--color-warn)" : "var(--color-accent-ink)"}
              textAnchor="middle"
              className="mono"
              fontWeight={600}
            >
              {d.total}
            </text>
          </g>
        );
      })}

      {/* trend line */}
      <path d={line} fill="none" stroke="var(--color-accent-deep)" strokeWidth={1.5} opacity={0.75} />
      {data.map((d, i) => {
        const x = padL + step * i + step / 2;
        const y = padT + chartH - (Math.min(d.total, maxVal) / maxVal) * chartH;
        return <circle key={i} cx={x} cy={y} r={2.5} fill="var(--color-accent-deep)" />;
      })}

      {/* 100% ref line */}
      <line
        x1={padL}
        x2={W - padR}
        y1={padT + chartH - (100 / maxVal) * chartH}
        y2={padT + chartH - (100 / maxVal) * chartH}
        stroke="var(--color-warn)"
        strokeDasharray="3 3"
        opacity={0.6}
      />
    </svg>
  );
}

function describeActivity(action: string, entityType: string, diff: unknown): string {
  const verbs: Record<string, string> = {
    create: "created",
    update: "updated",
    delete: "deleted",
    move: "moved",
    "comment.create": "commented on",
    "comment.update": "edited a comment on",
    "comment.delete": "removed a comment on",
  };
  const verb = verbs[action] ?? action;
  if (diff && typeof diff === "object") {
    const d = diff as Record<string, unknown>;
    if ("before" in d && "after" in d) {
      const b = d.before as Record<string, unknown>;
      const a = d.after as Record<string, unknown>;
      const keys = Object.keys(b ?? {});
      if (keys.length > 0) {
        const k = keys[0];
        return `${verb} ${entityType} ${k} ${String(b?.[k] ?? "—")} → ${String(a?.[k] ?? "—")}`;
      }
    }
    const name = (d.title as string) || (d.name as string);
    if (name) return `${verb} ${entityType} "${name}"`;
  }
  return `${verb} ${entityType}`;
}

function StatusRow({
  label, count, total, tone,
}: {
  label: string;
  count: number;
  total: number;
  tone: "muted" | "accent" | "ok";
}) {
  const pct = Math.round((count / total) * 100);
  const fg =
    tone === "ok" ? "var(--color-ok)" :
    tone === "accent" ? "var(--color-accent)" :
    "var(--color-muted)";
  return (
    <div className="font-mono">
      <div className="flex items-baseline justify-between text-[11px]">
        <span className="tracking-[0.1em] font-semibold" style={{ color: fg }}>{label}</span>
        <span className="text-muted">
          {count.toString().padStart(3, "0")} <span className="opacity-60">· {pct.toString().padStart(2, " ")}%</span>
        </span>
      </div>
      <div className="mt-1 h-[6px] bg-paper overflow-hidden border hairline">
        <div
          className="h-full transition-all duration-200"
          style={{ width: `${pct}%`, background: fg }}
        />
      </div>
    </div>
  );
}
