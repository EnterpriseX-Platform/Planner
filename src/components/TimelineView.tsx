"use client";
import { useMemo, useRef, useState } from "react";
import { differenceInCalendarDays, format, isSameMonth } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TaskDTO, PersonDTO, TagDTO, DependencyDTO } from "@/lib/types";
import { Avatar } from "./ui/Avatar";
import { daysInRange, isWeekend, rangeForZoom, stepAnchor, type Zoom } from "@/lib/dates";
import { TaskBar, TaskBarModel } from "./TaskBar";
import { useStore } from "@/lib/store";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  tags: TagDTO[];
  dependencies?: DependencyDTO[];
};

const ROW_H = 48;
const BAR_H = 26;
const LEFT_W = 180;
const MIN_DAY_PX = 14;
const MAX_DAY_PX = 70;

function overlaps(task: TaskDTO, from: Date, to: Date) {
  const s = new Date(task.startAt).getTime();
  const e = new Date(task.endAt).getTime();
  return e >= from.getTime() && s <= to.getTime();
}

export function TimelineView({ tasks, people, dependencies = [] }: Props) {
  const [hoverTaskId, setHoverTaskId] = useState<string | null>(null);
  const anchor = useStore((s) => s.anchor);
  const setAnchor = useStore((s) => s.setAnchor);
  const openTask = useStore((s) => s.openTask);
  const setNew = useStore((s) => s.setNewTaskOpen);
  const [zoom, setZoom] = useState<Zoom>("M");

  const anchorDate = useMemo(() => new Date(anchor), [anchor]);
  const { from, to } = useMemo(() => rangeForZoom(zoom, anchorDate), [zoom, anchorDate]);

  const totalDays = differenceInCalendarDays(to, from) + 1;
  let dayPx = Math.floor(1100 / totalDays);
  dayPx = Math.max(MIN_DAY_PX, Math.min(MAX_DAY_PX, dayPx));
  const gridWidth = totalDays * dayPx;

  const days = useMemo(() => daysInRange(from, to), [from, to]);
  const filtered = tasks.filter((t) => overlaps(t, from, to));

  type Row = {
    id: string;
    label: React.ReactNode;
    bars: TaskBarModel[];
    totalLoad?: number;
  };
  const rows: Row[] = [];
  const byPerson = new Map<string, TaskBarModel[]>();
  for (const t of filtered) {
    for (const a of t.assignments) {
      const arr = byPerson.get(a.personId) ?? [];
      arr.push({
        task: t,
        displayRole: a.role,
        displayAmount: a.amount,
        personIdContext: a.personId,
      });
      byPerson.set(a.personId, arr);
    }
  }
  for (const p of people) {
    const bars = byPerson.get(p.id) ?? [];
    const total = bars.reduce((acc, b) => acc + (b.displayAmount ?? 0), 0);
    rows.push({
      id: p.id,
      label: (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={p.name} color={p.color} size={26} />
          <div className="min-w-0">
            <div className="text-[12.5px] font-semibold text-ink truncate leading-tight">{p.name}</div>
            <div className="mt-0.5 flex items-center gap-1">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  total === 0
                    ? "bg-muted-soft"
                    : total <= 80
                    ? "bg-[#7AA27A]"
                    : total <= 110
                    ? "bg-[#D9A23A]"
                    : "bg-[#B8503F]"
                }`}
              />
              <span className="text-[10px] text-muted numeric">
                {total === 0 ? "idle" : `${total}%`}
              </span>
            </div>
          </div>
        </div>
      ),
      bars,
      totalLoad: total,
    });
  }

  function assignLane(bars: TaskBarModel[]): { bar: TaskBarModel; lane: number }[] {
    const sorted = [...bars].sort(
      (a, b) => new Date(a.task.startAt).getTime() - new Date(b.task.startAt).getTime(),
    );
    const laneEnds: number[] = [];
    const out: { bar: TaskBarModel; lane: number }[] = [];
    for (const b of sorted) {
      const s = new Date(b.task.startAt).getTime();
      const e = new Date(b.task.endAt).getTime();
      let placed = false;
      for (let i = 0; i < laneEnds.length; i++) {
        if (laneEnds[i] <= s) {
          laneEnds[i] = e;
          out.push({ bar: b, lane: i });
          placed = true;
          break;
        }
      }
      if (!placed) {
        laneEnds.push(e);
        out.push({ bar: b, lane: laneEnds.length - 1 });
      }
    }
    return out;
  }

  const rowPersonIds = rows.map((r) => r.id);

  // Pre-compute bar positions for dependency arrows.
  // Map taskId -> first anchor point {x,y,w}
  const rowHeights: number[] = [];
  const taskAnchors = new Map<string, { xStart: number; xEnd: number; y: number }>();
  {
    let yCursor = 0;
    for (const r of rows) {
      const laned = assignLane(r.bars);
      const laneCount = Math.max(1, ...laned.map((x) => x.lane + 1));
      const h = Math.max(ROW_H, laneCount * (BAR_H + 6) + 10);
      rowHeights.push(h);
      for (const { bar, lane } of laned) {
        if (taskAnchors.has(bar.task.id)) continue;
        const s = new Date(bar.task.startAt);
        const e = new Date(bar.task.endAt);
        const x = Math.max(0, differenceInCalendarDays(s, from)) * dayPx + 2;
        const dur = differenceInCalendarDays(e, s) + 1;
        const w = Math.max(dayPx * 0.8, dur * dayPx - 4);
        const laneTop = lane * (BAR_H + 6);
        taskAnchors.set(bar.task.id, {
          xStart: x,
          xEnd: x + w,
          y: yCursor + laneTop + BAR_H / 2,
        });
      }
      yCursor += h;
    }
  }
  const totalHeight = rowHeights.reduce((s, h) => s + h, 0);

  const visibleDeps = hoverTaskId
    ? dependencies.filter(
        (d) =>
          (d.fromTaskId === hoverTaskId || d.toTaskId === hoverTaskId) &&
          taskAnchors.has(d.fromTaskId) &&
          taskAnchors.has(d.toTaskId),
      )
    : [];

  const todayOffset = (() => {
    const today = new Date();
    const d = differenceInCalendarDays(today, from);
    if (d < 0 || d > totalDays - 1) return null;
    return (d + 0.5) * dayPx;
  })();

  // Month header grouping
  const monthGroups: { label: string; span: number }[] = [];
  {
    let cur: { label: string; span: number } | null = null;
    for (const d of days) {
      const key = format(d, "MMM yyyy");
      if (!cur || cur.label !== key) {
        cur = { label: key, span: 0 };
        monthGroups.push(cur);
      }
      cur.span++;
    }
  }

  const zooms: Zoom[] = ["Q", "M", "W", "D"];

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
            {format(from, "MMM yyyy")}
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

      {rows.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center px-6 text-muted">
          <div className="text-[14px]">No tasks in range.</div>
          <button
            onClick={() => setNew(true)}
            className="text-[13px] text-accent hover:underline"
          >
            Add a task
          </button>
        </div>
      ) : (
        <div ref={scrollRef} onWheel={handleWheel} className="flex-1 overflow-auto">
          <div className="min-w-max">
            <div className="sticky top-0 z-30 bg-paper border-b hairline">
              <div className="flex">
                <div style={{ width: LEFT_W }} className="shrink-0 flex items-end pb-1.5 px-4 text-[11px] uppercase tracking-wide text-muted font-semibold">
                  Team
                </div>
                <div className="flex" style={{ width: gridWidth }}>
                  {monthGroups.map((g, i) => (
                    <div
                      key={i}
                      style={{ width: g.span * dayPx }}
                      className="flex items-end pb-1.5 pl-2 text-[11px] text-ink-soft font-semibold"
                    >
                      {g.label}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex">
                <div style={{ width: LEFT_W }} className="shrink-0" />
                <div className="flex relative" style={{ width: gridWidth }}>
                  {days.map((d, i) => {
                    const isFirst = i === 0 || !isSameMonth(d, days[i - 1]);
                    return (
                      <div
                        key={i}
                        style={{ width: dayPx }}
                        className={`h-7 flex items-center justify-center relative text-[11px] numeric ${
                          isWeekend(d) ? "text-muted-soft" : "text-muted"
                        }`}
                      >
                        {isFirst && (
                          <div className="absolute left-0 top-0 bottom-0 w-px bg-[var(--color-rule)]" />
                        )}
                        {format(d, "d")}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="relative">
              {visibleDeps.length > 0 && (
                <svg
                  className="pointer-events-none absolute z-30"
                  style={{ left: LEFT_W, top: 0, width: gridWidth, height: totalHeight }}
                >
                  <defs>
                    <marker
                      id="dep-arrow"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M0,0 L8,4 L0,8 z" fill="var(--color-accent)" />
                    </marker>
                  </defs>
                  {visibleDeps.map((d) => {
                    const a = taskAnchors.get(d.fromTaskId)!;
                    const b = taskAnchors.get(d.toTaskId)!;
                    const x1 = a.xEnd;
                    const y1 = a.y;
                    const x2 = b.xStart;
                    const y2 = b.y;
                    const midX = (x1 + x2) / 2;
                    const path = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2 - 4} ${y2}`;
                    return (
                      <path
                        key={d.id}
                        d={path}
                        fill="none"
                        stroke="var(--color-accent)"
                        strokeWidth="1"
                        markerEnd="url(#dep-arrow)"
                      />
                    );
                  })}
                </svg>
              )}
              {todayOffset !== null && (
                <div
                  className="pointer-events-none absolute top-0 bottom-0 z-20"
                  style={{ left: LEFT_W + todayOffset, width: 0 }}
                >
                  <div className="h-full w-px bg-accent/60" />
                  <div
                    className="absolute -top-1 -left-[3px] h-[7px] w-[7px] rounded-full bg-accent"
                  />
                </div>
              )}
              {rows.map((r) => {
                const laned = assignLane(r.bars);
                const laneCount = Math.max(1, ...laned.map((x) => x.lane + 1));
                const h = Math.max(ROW_H, laneCount * (BAR_H + 6) + 10);
                return (
                  <div key={r.id} className="flex border-b hairline-soft">
                    <div
                      style={{ width: LEFT_W, height: h }}
                      className="shrink-0 px-4 py-2 sticky left-0 bg-paper z-10 flex items-center border-r hairline-soft"
                    >
                      {r.label}
                    </div>
                    <div className="relative" style={{ width: gridWidth, height: h }}>
                      {days.map((d, i) => {
                        const isMonthStart = i === 0 || !isSameMonth(d, days[i - 1]);
                        return (
                          <div
                            key={i}
                            className="absolute top-0 bottom-0"
                            style={{
                              left: i * dayPx,
                              width: dayPx,
                              background: isWeekend(d) ? "var(--color-weekend)" : "transparent",
                              borderLeft: isMonthStart
                                ? "1px solid var(--color-rule)"
                                : dayPx >= 28
                                ? "1px dashed var(--color-rule-soft)"
                                : "none",
                            }}
                          />
                        );
                      })}
                      {laned.map(({ bar, lane }, i) => {
                        const s = new Date(bar.task.startAt);
                        const e = new Date(bar.task.endAt);
                        const x = Math.max(0, differenceInCalendarDays(s, from)) * dayPx + 2;
                        const dur = differenceInCalendarDays(e, s) + 1;
                        const w = Math.max(dayPx * 0.8, dur * dayPx - 4);
                        const laneTop = lane * (BAR_H + 6);
                        return (
                          <div
                            key={bar.task.id + "-" + i}
                            style={{ position: "absolute", left: 0, top: laneTop }}
                            onMouseEnter={() => setHoverTaskId(bar.task.id)}
                            onMouseLeave={() => setHoverTaskId((h) => (h === bar.task.id ? null : h))}
                          >
                            <TaskBar
                              bar={bar}
                              x={x}
                              w={w}
                              dayPx={dayPx}
                              totalDays={totalDays}
                              rowHeight={ROW_H}
                              barHeight={BAR_H}
                              rowPersonIds={rowPersonIds}
                              onClick={() => openTask(bar.task.id)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
