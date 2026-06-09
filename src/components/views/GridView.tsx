"use client";
import { useMemo } from "react";
import { format, startOfWeek, addWeeks } from "date-fns";
import { TaskDTO, PersonDTO, TagDTO } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Avatar } from "../ui/Avatar";
import { GridCell } from "../ui/GridCell";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  tags: TagDTO[];
};

const LEFT_W = 180;
const CELL_W = 130;
const CELL_H = 56;
const WEEKS = 8;

function overlapDays(a1: Date, a2: Date, b1: Date, b2: Date): number {
  const s = Math.max(a1.getTime(), b1.getTime());
  const e = Math.min(a2.getTime(), b2.getTime());
  if (e < s) return 0;
  return Math.floor((e - s) / 86400000) + 1;
}

export function GridView({ tasks, people }: Props) {
  const anchor = useStore((s) => s.anchor);
  const firstWeek = useMemo(
    () => startOfWeek(new Date(anchor), { weekStartsOn: 1 }),
    [anchor],
  );
  const weeks = useMemo(
    () => Array.from({ length: WEEKS }, (_, i) => addWeeks(firstWeek, i)),
    [firstWeek],
  );

  function cellTasks(personId: string, weekStart: Date): { tasks: TaskDTO[]; load: number } {
    const wEnd = addWeeks(weekStart, 1);
    const wEndInclusive = new Date(wEnd.getTime() - 1);
    const list: TaskDTO[] = [];
    let load = 0;
    for (const t of tasks) {
      const a = t.assignments.find((x) => x.personId === personId);
      if (!a) continue;
      const s = new Date(t.startAt);
      const e = new Date(t.endAt);
      const od = overlapDays(s, e, weekStart, wEndInclusive);
      if (od > 0) {
        list.push(t);
        load += (a.amount / 100) * (od / 7) * 100;
      }
    }
    return { tasks: list, load };
  }

  return (
    <div className="h-full overflow-auto">
      <div className="min-w-max">
        {/* Header */}
        <div className="sticky top-0 z-20 bg-paper border-b hairline">
          <div className="flex">
            <div
              style={{ width: LEFT_W }}
              className="shrink-0 px-4 py-2.5 text-[11px] uppercase tracking-wide text-muted font-semibold"
            >
              Person
            </div>
            {weeks.map((w, i) => (
              <div
                key={i}
                style={{ width: CELL_W }}
                className="shrink-0 px-2 py-2.5 text-[11.5px] text-ink-soft font-medium border-l hairline-soft numeric"
              >
                {format(w, "MMM d")}
              </div>
            ))}
          </div>
        </div>

        {people.map((p) => {
          // compute total load this range for indicator
          let total = 0;
          for (const w of weeks) {
            total += cellTasks(p.id, w).load;
          }
          const avg = total / weeks.length;
          return (
            <div key={p.id} className="flex border-b hairline-soft">
              <div
                style={{ width: LEFT_W, height: CELL_H }}
                className="shrink-0 px-4 sticky left-0 bg-paper z-10 flex items-center gap-2.5 border-r hairline-soft"
              >
                <Avatar name={p.name} color={p.color} size={24} />
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-ink truncate">{p.name}</div>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        avg === 0
                          ? "bg-muted-soft"
                          : avg <= 80
                          ? "bg-[#7AA27A]"
                          : avg <= 110
                          ? "bg-[#D9A23A]"
                          : "bg-[#B8503F]"
                      }`}
                    />
                    <span className="text-[10px] text-muted numeric">{Math.round(avg)}% avg</span>
                  </div>
                </div>
              </div>
              {weeks.map((w, i) => {
                const { tasks: cTasks, load } = cellTasks(p.id, w);
                const wEnd = new Date(addWeeks(w, 1).getTime() - 1);
                return (
                  <div
                    key={i}
                    style={{ width: CELL_W, height: CELL_H }}
                    className="shrink-0 border-l hairline-soft relative"
                  >
                    <GridCell
                      tasks={cTasks}
                      weekStart={w}
                      weekEnd={wEnd}
                      personId={p.id}
                      totalLoad={load}
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
