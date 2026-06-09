"use client";
import { useMemo, useState, useRef, useEffect } from "react";
import { format, startOfWeek, addWeeks } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TaskDTO, PersonDTO, TagDTO, TimeOffDTO, HolidayDTO } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Avatar } from "../ui/Avatar";
import { stepAnchor, type Zoom } from "@/lib/dates";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  tags: TagDTO[];
  timeOffs?: TimeOffDTO[];
  holidays?: HolidayDTO[];
};

const LEFT_W = 180;
const CELL_W = 64;
const CELL_H = 36;
const WEEKS = 12;
const WEEKS_BY_ZOOM: Record<Zoom, number> = { Q: 13, M: 5, W: 2, D: 1 };

function overlapDays(a1: Date, a2: Date, b1: Date, b2: Date): number {
  const s = Math.max(a1.getTime(), b1.getTime());
  const e = Math.min(a2.getTime(), b2.getTime());
  if (e < s) return 0;
  return Math.floor((e - s) / 86400000) + 1;
}

function loadColor(load: number): { bg: string; ink: string; mark?: string } {
  if (load <= 0) return { bg: "transparent", ink: "transparent" };
  if (load <= 50) return { bg: "#E4EFD9", ink: "#3F5A2E" };
  if (load <= 80) return { bg: "#CFE0D3", ink: "#2F5A42" };
  if (load <= 100) return { bg: "#F1E2A2", ink: "#6E5A0E" };
  if (load <= 120) return { bg: "#F1C6B0", ink: "#82452A" };
  return { bg: "#F2CEC9", ink: "#8E3A3A", mark: "!" };
}

function countDaysInRange(start: Date, end: Date, predicate: (d: Date) => boolean): number {
  let n = 0;
  const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (cur.getTime() <= last.getTime()) {
    if (predicate(cur)) n++;
    cur.setDate(cur.getDate() + 1);
  }
  return n;
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isInRange(d: Date, s: Date, e: Date) {
  const t = d.getTime();
  return t >= new Date(s.getFullYear(), s.getMonth(), s.getDate()).getTime() &&
    t <= new Date(e.getFullYear(), e.getMonth(), e.getDate()).getTime();
}

export function WorkloadView({ tasks, people, timeOffs = [], holidays = [] }: Props) {
  const anchor = useStore((s) => s.anchor);
  const setAnchor = useStore((s) => s.setAnchor);
  const openTask = useStore((s) => s.openTask);
  const [zoom, setZoom] = useState<Zoom>("Q");
  const anchorDate = useMemo(() => new Date(anchor), [anchor]);
  const weeksCount = WEEKS_BY_ZOOM[zoom];
  const firstWeek = useMemo(
    () => startOfWeek(anchorDate, { weekStartsOn: 1 }),
    [anchorDate],
  );
  const weeks = useMemo(
    () => Array.from({ length: weeksCount }, (_, i) => addWeeks(firstWeek, i)),
    [firstWeek, weeksCount],
  );

  function loadFor(personId: string, weekStart: Date): {
    load: number;
    tasks: { task: TaskDTO; pct: number }[];
    availableDays: number;
    onLeaveAll: boolean;
  } {
    const wEndInclusive = new Date(addWeeks(weekStart, 1).getTime() - 1);
    let sumAssignDays = 0;
    const list: { task: TaskDTO; pct: number }[] = [];
    for (const t of tasks) {
      const a = t.assignments.find((x) => x.personId === personId);
      if (!a) continue;
      const od = overlapDays(new Date(t.startAt), new Date(t.endAt), weekStart, wEndInclusive);
      if (od > 0) {
        sumAssignDays += (a.amount / 100) * od;
        list.push({ task: t, pct: (a.amount / 100) * (od / 7) * 100 });
      }
    }
    // Count time-off and holiday days in this week for this person
    const toDays = countDaysInRange(weekStart, wEndInclusive, (d) => {
      return timeOffs.some(
        (to) =>
          to.personId === personId &&
          isInRange(d, new Date(to.startAt), new Date(to.endAt)),
      );
    });
    const holDays = countDaysInRange(weekStart, wEndInclusive, (d) =>
      holidays.some((h) => sameDay(new Date(h.date), d)),
    );
    const availableDays = Math.max(0, 7 - toDays - holDays);
    if (availableDays <= 0) {
      return { load: 0, tasks: list, availableDays: 0, onLeaveAll: true };
    }
    const load = (sumAssignDays / availableDays) * 100;
    return { load, tasks: list, availableDays, onLeaveAll: false };
  }

  // Aggregates
  const allLoads = useMemo(() => {
    const out: number[] = [];
    let overloaded = 0;
    for (const p of people) {
      let avg = 0;
      let any = false;
      for (const w of weeks) {
        const l = loadFor(p.id, w).load;
        if (l > 100) any = true;
        avg += l;
      }
      avg = avg / weeks.length;
      out.push(avg);
      if (any) overloaded++;
    }
    const teamAvg = out.length ? out.reduce((a, b) => a + b, 0) / out.length : 0;
    return { teamAvg, overloaded };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, people, weeks]);

  const [popup, setPopup] = useState<null | { personId: string; weekIdx: number }>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  function handleWheel(e: React.WheelEvent<HTMLDivElement>) {
    const el = scrollRef.current;
    if (!el || busyRef.current) return;
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
    if (dx === 0) return;
    const atRight = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    const atLeft = el.scrollLeft <= 0;
    if (dx > 0 && atRight) {
      busyRef.current = true;
      setAnchor(stepAnchor(zoom, anchorDate, 1).toISOString());
      requestAnimationFrame(() => {
        if (scrollRef.current) scrollRef.current.scrollLeft = 0;
        setTimeout(() => (busyRef.current = false), 200);
      });
    } else if (dx < 0 && atLeft) {
      busyRef.current = true;
      setAnchor(stepAnchor(zoom, anchorDate, -1).toISOString());
      requestAnimationFrame(() => {
        const node = scrollRef.current;
        if (node) node.scrollLeft = node.scrollWidth - node.clientWidth;
        setTimeout(() => (busyRef.current = false), 200);
      });
    }
  }

  const zooms: Zoom[] = ["Q", "M", "W", "D"];
  useEffect(() => {
    if (!popup) return;
    const onClick = (e: MouseEvent) => {
      if (!popRef.current?.contains(e.target as Node)) setPopup(null);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [popup]);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-4 py-2 border-b hairline-soft">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setAnchor(stepAnchor(zoom, anchorDate, -1).toISOString())}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-paper-deep"
            aria-label="Previous"
          >
            <ChevronLeft size={14} strokeWidth={2} />
          </button>
          <span className="text-[13px] font-semibold text-ink numeric min-w-[110px] text-center">
            {format(firstWeek, "MMM yyyy")}
          </span>
          <button
            onClick={() => setAnchor(stepAnchor(zoom, anchorDate, 1).toISOString())}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-paper-deep"
            aria-label="Next"
          >
            <ChevronRight size={14} strokeWidth={2} />
          </button>
          <button
            onClick={() => setAnchor(new Date().toISOString())}
            className="ml-1 h-7 px-2.5 text-[12px] rounded-md border hairline text-muted hover:text-ink hover:bg-paper-deep transition"
          >
            Today
          </button>
        </div>
        <div className="flex items-center gap-4 text-[12px]">
          <div>
            <span className="text-muted">Avg: </span>
            <span className="numeric font-semibold text-ink">{Math.round(allLoads.teamAvg)}%</span>
          </div>
          <div>
            <span className="text-muted">Overloaded: </span>
            <span className={`numeric font-semibold ${allLoads.overloaded > 0 ? "text-[#8E3A3A]" : "text-ink"}`}>
              {allLoads.overloaded}
            </span>
          </div>
          <div className="inline-flex items-center gap-0.5 rounded-md border hairline bg-paper-deep p-0.5">
            {zooms.map((z) => (
              <button
                key={z}
                onClick={() => setZoom(z)}
                title={{ Q: "Quarter", M: "Month", W: "Week", D: "Day" }[z]}
                className={`h-6 w-7 text-[11px] rounded font-semibold numeric transition ${
                  zoom === z
                    ? "bg-ink text-paper shadow-sm"
                    : "text-ink-soft hover:bg-paper hover:text-ink"
                }`}
              >
                {z}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div ref={scrollRef} onWheel={handleWheel} className="flex-1 overflow-auto relative">
        <div className="min-w-max">
          <div className="sticky top-0 z-20 bg-paper border-b hairline">
            <div className="flex">
              <div
                style={{ width: LEFT_W }}
                className="shrink-0 px-4 py-2 text-[11px] uppercase tracking-wide text-muted font-semibold"
              >
                Person
              </div>
              {weeks.map((w, i) => (
                <div
                  key={i}
                  style={{ width: CELL_W }}
                  className="shrink-0 py-2 text-center text-[11px] text-ink-soft font-medium border-l hairline-soft numeric"
                >
                  {format(w, "MMM d")}
                </div>
              ))}
            </div>
          </div>

          {people.map((p) => (
            <div key={p.id} className="flex border-b hairline-soft">
              <div
                style={{ width: LEFT_W, height: CELL_H }}
                className="shrink-0 px-4 sticky left-0 bg-paper z-10 flex items-center gap-2 border-r hairline-soft"
              >
                <Avatar name={p.name} color={p.color} size={22} />
                <span className="text-[12.5px] font-semibold text-ink truncate">{p.name}</span>
                {timeOffs.some(
                  (to) =>
                    to.personId === p.id &&
                    new Date(to.endAt) >= firstWeek &&
                    new Date(to.startAt) <= addWeeks(firstWeek, weeksCount),
                ) && (
                  <span className="text-muted" title="Has time-off in range">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                  </span>
                )}
              </div>
              {weeks.map((w, i) => {
                const res = loadFor(p.id, w);
                const { load, onLeaveAll } = res;
                const c = loadColor(load);
                const isPop = popup?.personId === p.id && popup?.weekIdx === i;
                return (
                  <div
                    key={i}
                    style={{ width: CELL_W, height: CELL_H }}
                    className="shrink-0 border-l hairline-soft relative"
                  >
                    <button
                      onClick={() => setPopup(isPop ? null : { personId: p.id, weekIdx: i })}
                      className="absolute inset-[3px] rounded-md flex items-center justify-center text-[10px] font-semibold numeric hover:brightness-95 transition"
                      style={
                        onLeaveAll
                          ? {
                              background:
                                "repeating-linear-gradient(-45deg, var(--color-weekend, #eee), var(--color-weekend, #eee) 4px, transparent 4px, transparent 8px)",
                              color: "var(--color-muted)",
                            }
                          : { background: c.bg, color: c.ink }
                      }
                      title={onLeaveAll ? "on leave" : `${Math.round(load)}%`}
                    >
                      {onLeaveAll ? (
                        <span className="text-[9px] uppercase tracking-wider">on leave</span>
                      ) : load > 0 ? (
                        <span className="text-[11.5px]">
                          {Math.round(load)}{c.mark ?? ""}
                        </span>
                      ) : null}
                    </button>
                    {isPop && (
                      <div
                        ref={popRef}
                        className="absolute z-30 top-full left-0 mt-1 w-[260px] rounded-lg border hairline bg-paper shadow-[0_10px_30px_-8px_rgba(28,25,20,0.25)] scale-in p-2"
                      >
                        <div className="text-[11px] text-muted px-1 mb-1.5">
                          Week of {format(w, "MMM d")} · <span className="text-ink font-semibold numeric">{Math.round(load)}%</span>
                        </div>
                        {loadFor(p.id, w).tasks.map(({ task, pct }) => (
                          <button
                            key={task.id}
                            onClick={() => { setPopup(null); openTask(task.id); }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-paper-deep text-left"
                          >
                            <span className="flex-1 text-[12.5px] text-ink truncate">{task.title}</span>
                            <span className="text-[11px] numeric text-muted">{Math.round(pct)}%</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function computeWorkloadAlert(
  tasks: TaskDTO[],
  people: PersonDTO[],
  anchorIso: string,
  timeOffs: TimeOffDTO[] = [],
  holidays: HolidayDTO[] = [],
): boolean {
  const firstWeek = startOfWeek(new Date(anchorIso), { weekStartsOn: 1 });
  for (let i = 0; i < WEEKS; i++) {
    const w = addWeeks(firstWeek, i);
    const wEnd = new Date(addWeeks(w, 1).getTime() - 1);
    for (const p of people) {
      let assignDays = 0;
      for (const t of tasks) {
        const a = t.assignments.find((x) => x.personId === p.id);
        if (!a) continue;
        const od = overlapDays(new Date(t.startAt), new Date(t.endAt), w, wEnd);
        if (od > 0) assignDays += (a.amount / 100) * od;
      }
      const toDays = countDaysInRange(w, wEnd, (d) =>
        timeOffs.some(
          (to) =>
            to.personId === p.id &&
            isInRange(d, new Date(to.startAt), new Date(to.endAt)),
        ),
      );
      const holDays = countDaysInRange(w, wEnd, (d) =>
        holidays.some((h) => sameDay(new Date(h.date), d)),
      );
      const availableDays = Math.max(0, 7 - toDays - holDays);
      if (availableDays <= 0) continue;
      const load = (assignDays / availableDays) * 100;
      if (load > 100) return true;
    }
  }
  return false;
}
