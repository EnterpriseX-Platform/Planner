"use client";
import { useMemo, useRef, useState } from "react";
import { addDays, addWeeks, differenceInCalendarDays, format, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight, AlertTriangle, Inbox, GripVertical } from "lucide-react";
import { TaskDTO, PersonDTO, TeamDTO, TimeOffDTO, HolidayDTO } from "@/lib/types";
import type { RequestDTO } from "@/app/actions-org";
import { useStore } from "@/lib/store";
import { Avatar } from "../ui/Avatar";
import { approveRequestToAssignment } from "@/app/actions-org";
import { updateTask } from "@/app/actions";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  teams: TeamDTO[];
  requests: RequestDTO[];
  timeOffs: TimeOffDTO[];
  holidays: HolidayDTO[];
};

type Zoom = "Q" | "M" | "W" | "D";
const WEEKS_BY_ZOOM: Record<Zoom, number> = { Q: 12, M: 4, W: 1, D: 1 };
const WEEK_CELL_W = 64;
const DAY_CELL_W = 44;
const LEFT_W = 220;
const ROW_H = 44;

function weekLoad(tasks: TaskDTO[], personId: string, weekStart: Date): number {
  const weekEnd = addDays(weekStart, 6);
  let sum = 0;
  for (const t of tasks) {
    const s = new Date(t.startAt);
    const e = new Date(t.endAt);
    if (e < weekStart || s > weekEnd) continue;
    const overlapStart = s > weekStart ? s : weekStart;
    const overlapEnd = e < weekEnd ? e : weekEnd;
    const days = Math.max(1, differenceInCalendarDays(overlapEnd, overlapStart) + 1);
    const fraction = days / 7;
    for (const a of t.assignments) {
      if (a.personId !== personId) continue;
      sum += a.amount * fraction;
    }
  }
  return sum;
}

// Day-level load — sum of allocation % for tasks covering this day.
function dayLoad(tasks: TaskDTO[], personId: string, day: Date): number {
  const ts = day.getTime();
  let sum = 0;
  for (const t of tasks) {
    const s = new Date(t.startAt).getTime();
    const e = new Date(t.endAt).getTime();
    // Convert to start-of-day comparison
    const sDay = new Date(new Date(s).setHours(0,0,0,0)).getTime();
    const eDay = new Date(new Date(e).setHours(23,59,59,999)).getTime();
    if (ts < sDay || ts > eDay) continue;
    for (const a of t.assignments) {
      if (a.personId !== personId) continue;
      sum += a.amount;
    }
  }
  return sum;
}

function loadClass(pct: number) {
  if (pct <= 0) return "bg-transparent";
  if (pct <= 50) return "bg-[color:var(--color-sage-fill)] text-[color:var(--color-sage-ink)]";
  if (pct <= 80) return "bg-[color:var(--color-mint-fill)] text-[color:var(--color-mint-ink)]";
  if (pct <= 100) return "bg-[color:var(--color-butter-fill)] text-[color:var(--color-butter-ink)]";
  if (pct <= 120) return "bg-[color:var(--color-peach-fill)] text-[color:var(--color-peach-ink)]";
  return "bg-[color:var(--color-rose-fill)] text-[color:var(--color-rose-ink)]";
}

export function PlanView({ tasks, people, teams, requests, timeOffs, holidays }: Props) {
  const [zoom, setZoom] = useState<Zoom>("M");
  const [dragReq, setDragReq] = useState<RequestDTO | null>(null);
  const [selectedReq, setSelectedReq] = useState<RequestDTO | null>(null);
  const [hoverCell, setHoverCell] = useState<{ personId: string; weekIdx: number } | null>(null);
  const [collapsedTeams, setCollapsedTeams] = useState<Set<string>>(new Set());
  const [assigning, setAssigning] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(true);
  const anchor = useStore((s) => s.anchor);
  const setAnchor = useStore((s) => s.setAnchor);
  const openTask = useStore((s) => s.openTask);
  const setNew = useStore((s) => s.setNewTaskOpen);
  const pushToast = useStore((s) => s.pushToast);

  const anchorDate = useMemo(() => new Date(anchor), [anchor]);
  const weekStart = useMemo(
    () => startOfWeek(anchorDate, { weekStartsOn: 1 }),
    [anchorDate],
  );
  const weeksCount = WEEKS_BY_ZOOM[zoom];
  const weeks = useMemo(
    () => Array.from({ length: weeksCount }, (_, i) => addWeeks(weekStart, i)),
    [weekStart, weeksCount],
  );
  const isDayMode = zoom === "D";
  const CELL_W = isDayMode ? DAY_CELL_W : WEEK_CELL_W;
  // Day cells: 7 days from weekStart. In D mode, "cells" = days, not weeks.
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const cells = isDayMode ? days : weeks;

  function loadAt(personId: string, cellIdx: number): number {
    return isDayMode ? dayLoad(tasks, personId, cells[cellIdx]) : weekLoad(tasks, personId, cells[cellIdx]);
  }

  const teamOf = useMemo(() => {
    const m = new Map<string, TeamDTO | null>();
    for (const p of people) {
      m.set(p.id, teams.find((t) => t.id === p.teamId) ?? null);
    }
    return m;
  }, [people, teams]);

  // Group people by team
  const grouped = useMemo(() => {
    const out = new Map<string, { team: TeamDTO | null; people: PersonDTO[] }>();
    for (const p of people) {
      const team = teamOf.get(p.id) ?? null;
      const key = team?.id ?? "__unassigned";
      if (!out.has(key)) out.set(key, { team, people: [] });
      out.get(key)!.people.push(p);
    }
    return out;
  }, [people, teamOf]);

  function stepAnchor(dir: 1 | -1) {
    const shift = zoom === "Q" ? 12 : zoom === "M" ? 4 : 1;
    setAnchor(addWeeks(anchorDate, shift * dir).toISOString());
  }

  // DRAG: compute preview impact of dropping dragReq onto (personId, weekIdx)
  const activeReq = dragReq ?? selectedReq;
  function previewImpact(personId: string, cellIdx: number) {
    if (!activeReq) return null;
    const existing = loadAt(personId, cellIdx);
    const reqDays = differenceInCalendarDays(new Date(activeReq.endAt), new Date(activeReq.startAt)) + 1;
    const added = isDayMode ? activeReq.allocationPct : activeReq.allocationPct * (Math.min(7, reqDays) / 7);
    return { before: existing, after: existing + added, delta: added };
  }

  async function onDrop(personId: string, weekIdx: number) {
    const req = dragReq ?? selectedReq;
    if (!req) return;
    const targetWeek = cells[weekIdx];
    // Snap start to target week, keep original duration
    const origDuration = Math.max(
      0,
      differenceInCalendarDays(new Date(req.endAt), new Date(req.startAt)),
    );
    const newStart = targetWeek;
    const newEnd = addDays(newStart, origDuration);
    setAssigning(true);
    try {
      await approveRequestToAssignment({
        requestId: req.id,
        personId,
        startAt: newStart.toISOString(),
        endAt: newEnd.toISOString(),
        allocationPct: req.allocationPct,
      });
      pushToast({ label: `Assigned "${req.title}" → ${people.find((p) => p.id === personId)?.name}` });
      setDragReq(null);
      setSelectedReq(null);
      setHoverCell(null);
    } catch (e) {
      pushToast({ label: `Failed: ${(e as Error).message}` });
    } finally {
      setAssigning(false);
    }
  }

  // Drag an existing assignment (task bar) → reassign to another person/week
  const [dragTask, setDragTask] = useState<{ taskId: string; fromPersonId: string } | null>(null);

  async function onDropExistingTask(toPersonId: string, weekIdx: number) {
    if (!dragTask) return;
    const task = tasks.find((t) => t.id === dragTask.taskId);
    if (!task) return;
    const targetWeek = cells[weekIdx];
    const duration = Math.max(0, differenceInCalendarDays(new Date(task.endAt), new Date(task.startAt)));
    const newStart = targetWeek;
    const newEnd = addDays(newStart, duration);
    try {
      // Reschedule
      await updateTask(task.id, {
        title: task.title,
        startAt: newStart.toISOString(),
        endAt: newEnd.toISOString(),
        status: task.status,
        assignments: task.assignments.map((a) => ({
          personId: a.personId === dragTask.fromPersonId ? toPersonId : a.personId,
          role: a.role,
          amount: a.amount,
        })),
        tagIds: task.tags.map((t) => t.tagId),
      });
      pushToast({ label: "Task moved" });
    } catch (e) {
      pushToast({ label: `Failed: ${(e as Error).message}` });
    } finally {
      setDragTask(null);
      setHoverCell(null);
    }
  }

  const teamEntries = useMemo(() => {
    const entries = Array.from(grouped.entries());
    entries.sort((a, b) => (a[1].team?.name ?? "~").localeCompare(b[1].team?.name ?? "~"));
    return entries;
  }, [grouped]);

  return (
    <div className="h-full flex flex-col">
      {/* Top toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b hairline">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setInboxOpen((v) => !v)}
            className="h-7 px-2 inline-flex items-center gap-1.5 border hairline text-[11.5px] text-muted hover:text-ink hover:bg-paper-deep"
            title="Toggle inbox"
          >
            <Inbox size={12} strokeWidth={1.8} />
            inbox ({requests.length})
          </button>
          <div className="w-px h-5 bg-[var(--color-rule)] mx-1" />
          <button
            onClick={() => stepAnchor(-1)}
            className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-ink hover:bg-paper-deep"
          >
            <ChevronLeft size={12} />
          </button>
          <span className="text-[12px] font-semibold numeric min-w-[140px] text-center lowercase">
            {isDayMode
              ? `${format(weekStart, "EEE d")} → ${format(addDays(weekStart, 6), "EEE d MMM")}`
              : `${format(weekStart, "MMM d")} — ${format(addDays(weekStart, weeksCount * 7 - 1), "MMM d")}`}
          </span>
          <button
            onClick={() => stepAnchor(1)}
            className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-ink hover:bg-paper-deep"
          >
            <ChevronRight size={12} />
          </button>
          <button
            onClick={() => setAnchor(new Date().toISOString())}
            className="ml-1 h-7 px-2 text-[11.5px] border hairline text-muted hover:text-ink hover:bg-paper-deep"
          >
            today
          </button>
        </div>
        <div className="inline-flex items-center gap-0.5 border hairline bg-paper-deep p-0.5">
          {(["Q", "M", "W", "D"] as Zoom[]).map((z) => (
            <button
              key={z}
              onClick={() => setZoom(z)}
              className={`h-6 w-7 text-[11px] font-semibold numeric transition ${
                zoom === z ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper hover:text-ink"
              }`}
              title={{ Q: "12 weeks", M: "4 weeks", W: "1 week", D: "7 days" }[z]}
            >
              {z}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex">
        {/* LEFT — Request inbox */}
        {inboxOpen && (
          <aside className="w-[280px] shrink-0 border-r hairline bg-paper-deep/40 flex flex-col">
            <div className="px-3 py-2 text-[10.5px] uppercase tracking-[0.14em] text-muted font-semibold border-b hairline flex items-center justify-between">
              <span>// inbox · pending</span>
              <span className="text-accent">{requests.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {requests.length === 0 && (
                <div className="text-[12px] text-muted px-2 py-6 text-center">~ no pending requests ~</div>
              )}
              {requests.map((r) => (
                <div
                  key={r.id}
                  draggable
                  onDragStart={(e) => {
                    setDragReq(r);
                    e.dataTransfer.effectAllowed = "move";
                    try { e.dataTransfer.setData("text/plain", r.id); } catch {}
                  }}
                  onDragEnd={() => { setDragReq(null); setHoverCell(null); }}
                  onClick={() => setSelectedReq(selectedReq?.id === r.id ? null : r)}
                  role="button"
                  tabIndex={0}
                  className={`p-2 border hairline bg-paper cursor-pointer active:cursor-grabbing transition ${
                    dragReq?.id === r.id || selectedReq?.id === r.id
                      ? "border-accent ring-1 ring-accent"
                      : "hover:border-[var(--color-muted-soft)]"
                  }`}
                  style={{
                    borderLeft: `3px solid ${
                      r.priority === "URGENT" ? "var(--color-danger)" :
                      r.priority === "HIGH" ? "var(--color-warn)" :
                      r.priority === "MED" ? "var(--color-accent)" : "var(--color-muted-soft)"
                    }`,
                  }}
                >
                  <div className="flex items-start gap-1.5">
                    <GripVertical size={12} className="text-muted-soft shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-semibold text-ink truncate">{r.title}</div>
                      <div className="text-[10.5px] text-muted mt-0.5 flex items-center gap-1.5">
                        <span>{r.role}</span>
                        <span className="text-muted-soft">·</span>
                        <span className="text-accent">{r.allocationPct}%</span>
                        <span className="text-muted-soft">·</span>
                        <span>{format(new Date(r.startAt), "MMM d")}</span>
                      </div>
                      {r.skills.length > 0 && (
                        <div className="flex flex-wrap gap-0.5 mt-1">
                          {r.skills.map((s) => (
                            <span key={s.id} className="text-[9.5px] px-1 py-px bg-paper-deep text-muted border hairline">
                              {s.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-3 py-1.5 border-t hairline text-[10px] text-muted">
              drag → drop on person × week
            </div>
          </aside>
        )}

        {/* RIGHT — Timeline grid grouped by team */}
        <div className="flex-1 min-h-0 overflow-auto">
          <div className="min-w-max">
            {/* Week header */}
            <div className="sticky top-0 z-20 bg-paper border-b hairline flex">
              <div style={{ width: LEFT_W }} className="shrink-0 px-4 py-2 text-[10.5px] uppercase tracking-[0.14em] text-muted font-semibold">
                person / team
              </div>
              {cells.map((c, i) => (
                <div
                  key={i}
                  style={{ width: CELL_W }}
                  className="shrink-0 py-2 text-center text-[10.5px] text-ink-soft font-medium border-l hairline-soft numeric"
                >
                  {isDayMode ? (
                    <>
                      <div>{format(c, "EEE")}</div>
                      <div className="text-muted text-[9.5px]">{format(c, "d MMM")}</div>
                    </>
                  ) : (
                    <>
                      <div>W{format(c, "ww")}</div>
                      <div className="text-muted text-[9.5px]">{format(c, "MMM d")}</div>
                    </>
                  )}
                </div>
              ))}
            </div>

            {/* Rows by team */}
            {teamEntries.map(([key, group]) => {
              const isCollapsed = collapsedTeams.has(key);
              const teamPeople = group.people;
              const avgLoad = teamPeople.length
                ? teamPeople.reduce(
                    (acc, p) => acc + cells.reduce((s, _c, idx) => s + loadAt(p.id, idx), 0) / cells.length,
                    0,
                  ) / teamPeople.length
                : 0;
              return (
                <div key={key}>
                  {/* Team header */}
                  <div className="flex bg-paper-deep/60 border-b hairline-soft sticky">
                    <button
                      onClick={() => {
                        const next = new Set(collapsedTeams);
                        if (isCollapsed) next.delete(key);
                        else next.add(key);
                        setCollapsedTeams(next);
                      }}
                      style={{ width: LEFT_W }}
                      className="shrink-0 px-3 py-1.5 flex items-center gap-2 text-left hover:bg-paper-deep"
                    >
                      <span className="text-muted text-[10px] w-3">{isCollapsed ? "▸" : "▾"}</span>
                      {group.team && (
                        <span
                          className="h-2 w-2 shrink-0"
                          style={{ background: group.team.color ?? "var(--color-muted)" }}
                        />
                      )}
                      <span className="text-[11.5px] font-semibold text-ink uppercase tracking-wider">
                        {group.team?.name ?? "unassigned"}
                      </span>
                      <span className="text-[10px] text-muted">· {teamPeople.length}</span>
                      <span className="ml-auto text-[10px] text-muted">avg {Math.round(avgLoad)}%</span>
                    </button>
                    <div style={{ width: cells.length * CELL_W }} className="border-l hairline-soft" />
                  </div>

                  {/* Person rows */}
                  {!isCollapsed && teamPeople.map((p) => (
                    <div key={p.id} className="flex border-b hairline-soft">
                      <div style={{ width: LEFT_W, height: ROW_H }} className="shrink-0 px-3 flex items-center gap-2 border-r hairline-soft">
                        <Avatar name={p.name} color={p.color} size={22} />
                        <span className="text-[12px] font-medium text-ink truncate">{p.name}</span>
                      </div>
                      {cells.map((c, wi) => {
                        const load = loadAt(p.id, wi);
                        const preview = hoverCell?.personId === p.id && hoverCell.weekIdx === wi
                          ? previewImpact(p.id, wi)
                          : null;
                        const displayLoad = preview ? preview.after : load;
                        const isOver = displayLoad > 100;
                        return (
                          <div
                            key={wi}
                            style={{ width: CELL_W, height: ROW_H }}
                            onDragOver={(e) => {
                              if (dragReq || dragTask) {
                                e.preventDefault();
                                setHoverCell({ personId: p.id, weekIdx: wi });
                              }
                            }}
                            onDragLeave={() => {
                              if (hoverCell?.personId === p.id && hoverCell.weekIdx === wi) setHoverCell(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (dragReq) onDrop(p.id, wi);
                              else if (dragTask) onDropExistingTask(p.id, wi);
                            }}
                            onMouseEnter={() => {
                              if (selectedReq) setHoverCell({ personId: p.id, weekIdx: wi });
                            }}
                            onClick={() => {
                              if (selectedReq) onDrop(p.id, wi);
                            }}
                            className={`shrink-0 border-l hairline-soft relative transition ${
                              preview ? "ring-1 ring-accent" : ""
                            } ${selectedReq ? "cursor-pointer hover:bg-paper-deep/40" : ""}`}
                          >
                            <div className={`absolute inset-[2px] flex items-center justify-center text-[10.5px] font-semibold ${loadClass(displayLoad)}`}>
                              {displayLoad > 0 && (
                                <span className={isOver ? "font-bold" : ""}>
                                  {Math.round(displayLoad)}
                                  {isOver && "!"}
                                </span>
                              )}
                              {preview && (
                                <span className="absolute -top-5 left-1 text-[9.5px] bg-paper border hairline px-1 z-10 whitespace-nowrap pointer-events-none">
                                  {Math.round(preview.before)} → <span className={isOver ? "text-[var(--color-danger)]" : "text-accent"}>
                                    {Math.round(preview.after)}%
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              );
            })}

            {people.length === 0 && (
              <div className="p-10 text-center text-muted text-[12px]">
                No people. <button onClick={() => setNew(true)} className="text-accent underline">Add someone</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom statusline */}
      <div className="statusline">
        <span className="seg-bg">plan</span>
        <span>{weeks.length}w · zoom:{zoom}</span>
        <span>inbox:{requests.length}</span>
        {dragReq && (
          <span className="text-[var(--color-warn)]">
            <AlertTriangle size={10} className="inline" /> dragging "{dragReq.title}" — drop on person×week
          </span>
        )}
        {selectedReq && !dragReq && (
          <span className="text-accent">
            <AlertTriangle size={10} className="inline" /> selected: "{selectedReq.title}" — click a cell to assign
            <button type="button" onClick={() => setSelectedReq(null)} className="ml-2 opacity-70 hover:opacity-100">[esc]</button>
          </span>
        )}
        {assigning && <span className="text-accent">assigning…</span>}
        <span className="ml-auto opacity-70">drag or click request → cell · click task to open</span>
      </div>
    </div>
  );
}
