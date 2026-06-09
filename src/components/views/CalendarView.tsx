"use client";
import { useMemo } from "react";
import { addDays, format, startOfWeek, isSameDay } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TaskDTO, PersonDTO, TagDTO, TimeOffDTO, HolidayDTO } from "@/lib/types";
import { hashTint } from "@/lib/colors";
import { useStore } from "@/lib/store";
import { Avatar } from "../ui/Avatar";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  tags: TagDTO[];
  timeOffs?: TimeOffDTO[];
  holidays?: HolidayDTO[];
};

const LEFT_W = 180;
const CELL_MIN_H = 60;

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function CalendarView({ tasks, people, timeOffs = [], holidays = [] }: Props) {
  const anchor = useStore((s) => s.anchor);
  const setAnchor = useStore((s) => s.setAnchor);
  const openTask = useStore((s) => s.openTask);
  const setNew = useStore((s) => s.setNewTaskOpen);

  const weekStart = useMemo(
    () => startOfWeek(new Date(anchor), { weekStartsOn: 1 }),
    [anchor],
  );
  const weekEnd = addDays(weekStart, 6);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  function tasksForDay(personId: string, day: Date): TaskDTO[] {
    return tasks.filter((t) => {
      if (!t.assignments.some((a) => a.personId === personId)) return false;
      const s = new Date(t.startAt);
      const e = new Date(t.endAt);
      return day.getTime() >= new Date(s.getFullYear(), s.getMonth(), s.getDate()).getTime() &&
        day.getTime() <= new Date(e.getFullYear(), e.getMonth(), e.getDate()).getTime();
    });
  }

  function navigate(dir: -1 | 1) {
    setAnchor(addDays(new Date(anchor), dir * 7).toISOString());
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b hairline-soft">
        <button
          onClick={() => navigate(-1)}
          className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-paper-deep"
          aria-label="Previous week"
        >
          <ChevronLeft size={14} strokeWidth={2} />
        </button>
        <div className="text-[13px] font-semibold text-ink numeric">
          {format(weekStart, "MMM d")} – {format(weekEnd, "MMM d, yyyy")}
        </div>
        <button
          onClick={() => navigate(1)}
          className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-paper-deep"
          aria-label="Next week"
        >
          <ChevronRight size={14} strokeWidth={2} />
        </button>
        <button
          onClick={() => setAnchor(new Date().toISOString())}
          className="ml-2 h-7 px-2.5 text-[12px] rounded-md border hairline text-muted hover:text-ink hover:bg-paper-deep transition"
        >
          Today
        </button>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="min-w-max">
          {/* Day header */}
          <div className="sticky top-0 z-20 bg-paper border-b hairline flex">
            <div style={{ width: LEFT_W }} className="shrink-0 px-4 py-2 text-[11px] uppercase tracking-wide text-muted font-semibold">
              Person
            </div>
            <div className="flex flex-1">
              {days.map((d, i) => {
                const today = isSameDay(d, new Date());
                const weekend = i >= 5;
                return (
                  <div
                    key={i}
                    className={`flex-1 min-w-[120px] px-2 py-2 border-l hairline-soft text-[11.5px] ${weekend ? "bg-weekend/30" : ""}`}
                  >
                    <div className="uppercase tracking-wide text-muted font-semibold text-[10px]">
                      {format(d, "EEE")}
                    </div>
                    <div className={`numeric font-semibold ${today ? "text-accent" : "text-ink"}`}>
                      {format(d, "d")}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {people.map((p) => (
            <div key={p.id} className="flex border-b hairline-soft" style={{ minHeight: CELL_MIN_H }}>
              <div
                style={{ width: LEFT_W }}
                className="shrink-0 px-4 py-2 sticky left-0 bg-paper z-10 flex items-center gap-2 border-r hairline-soft"
              >
                <Avatar name={p.name} color={p.color} size={22} />
                <span className="text-[12.5px] font-semibold text-ink truncate">{p.name}</span>
              </div>
              <div className="flex flex-1">
                {days.map((d, i) => {
                  const list = tasksForDay(p.id, d);
                  const weekend = i >= 5;
                  const onLeave = timeOffs.some(
                    (to) =>
                      to.personId === p.id &&
                      d >= new Date(new Date(to.startAt).setHours(0, 0, 0, 0)) &&
                      d <= new Date(new Date(to.endAt).setHours(23, 59, 59, 999)),
                  );
                  const isHoliday = holidays.some((h) => sameDay(new Date(h.date), d));
                  const leaveStyle = onLeave || isHoliday
                    ? {
                        backgroundImage:
                          "repeating-linear-gradient(-45deg, var(--color-weekend, #eee), var(--color-weekend, #eee) 4px, transparent 4px, transparent 8px)",
                      }
                    : undefined;
                  return (
                    <div
                      key={i}
                      style={leaveStyle}
                      className={`flex-1 min-w-[120px] border-l hairline-soft p-1 flex flex-col gap-0.5 ${weekend ? "bg-[var(--color-weekend)]/40" : ""}`}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).dataset.pill) return;
                        setNew(true, {
                          personId: p.id,
                          startAt: d.toISOString(),
                          endAt: d.toISOString(),
                        });
                      }}
                    >
                      {list.map((t) => {
                        const seed = t.tags.find((x) => x.tag.kind === "project")?.tag.name || t.title;
                        const tint = hashTint(seed);
                        return (
                          <button
                            key={t.id}
                            data-pill
                            onClick={(e) => { e.stopPropagation(); openTask(t.id); }}
                            className="text-left rounded-md px-1.5 py-1 text-[11px] truncate border hover:brightness-95 transition"
                            style={{ background: tint.fill, borderColor: tint.edge, color: tint.ink }}
                            title={t.title}
                          >
                            {t.title}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
