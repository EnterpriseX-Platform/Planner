"use client";
import { useMemo, useState } from "react";
import { addDays, addWeeks, differenceInCalendarDays, format, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight, AlertTriangle } from "lucide-react";
import type { TaskDTO, PersonDTO, TeamDTO, TimeOffDTO, HolidayDTO } from "@/lib/types";
import { useStore } from "@/lib/store";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  teams: TeamDTO[];
  timeOffs: TimeOffDTO[];
  holidays: HolidayDTO[];
  skills: { id: string; name: string; category: string | null }[];
};

const CELL_W = 56;
const LEFT_W = 220;
const ROW_H = 34;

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

function loadClass(pct: number) {
  if (pct <= 0) return "bg-transparent";
  if (pct <= 50) return "bg-[color:var(--color-sage-fill)] text-[color:var(--color-sage-ink)]";
  if (pct <= 80) return "bg-[color:var(--color-mint-fill)] text-[color:var(--color-mint-ink)]";
  if (pct <= 100) return "bg-[color:var(--color-butter-fill)] text-[color:var(--color-butter-ink)]";
  if (pct <= 120) return "bg-[color:var(--color-peach-fill)] text-[color:var(--color-peach-ink)]";
  return "bg-[color:var(--color-rose-fill)] text-[color:var(--color-rose-ink)]";
}

type Mode = "dept" | "team" | "person";

export function CapacityView({ tasks, people, teams }: Props) {
  const anchor = useStore((s) => s.anchor);
  const setAnchor = useStore((s) => s.setAnchor);
  const anchorDate = useMemo(() => new Date(anchor), [anchor]);
  const [weeksCount, setWeeksCount] = useState(12);
  const [mode, setMode] = useState<Mode>("team");

  const weekStart = useMemo(() => startOfWeek(anchorDate, { weekStartsOn: 1 }), [anchorDate]);
  const weeks = useMemo(
    () => Array.from({ length: weeksCount }, (_, i) => addWeeks(weekStart, i)),
    [weekStart, weeksCount],
  );

  const teamsById = useMemo(() => {
    const m = new Map<string, TeamDTO>();
    for (const t of teams) m.set(t.id, t);
    return m;
  }, [teams]);

  // Build rollup: dept → team → person
  type Row = { key: string; label: string; level: 0 | 1 | 2; members: PersonDTO[]; color?: string | null };
  const rows: Row[] = useMemo(() => {
    const result: Row[] = [];
    const byDept = new Map<string, { name: string; color: string | null; teams: Map<string, { team: TeamDTO; people: PersonDTO[] }> }>();
    const unassigned: PersonDTO[] = [];

    for (const p of people) {
      const team = p.teamId ? teamsById.get(p.teamId) : null;
      if (!team) {
        unassigned.push(p);
        continue;
      }
      if (!byDept.has(team.departmentId)) {
        byDept.set(team.departmentId, {
          name: team.departmentName,
          color: team.color,
          teams: new Map(),
        });
      }
      const deptBucket = byDept.get(team.departmentId)!;
      if (!deptBucket.teams.has(team.id)) {
        deptBucket.teams.set(team.id, { team, people: [] });
      }
      deptBucket.teams.get(team.id)!.people.push(p);
    }

    for (const [deptId, dept] of byDept) {
      const allPeople: PersonDTO[] = [];
      for (const { people: teamPeople } of dept.teams.values()) allPeople.push(...teamPeople);
      if (mode === "dept") {
        result.push({ key: `d:${deptId}`, label: dept.name, level: 0, members: allPeople, color: dept.color });
      } else {
        result.push({ key: `d:${deptId}`, label: dept.name, level: 0, members: allPeople, color: dept.color });
        for (const [teamId, teamBucket] of dept.teams) {
          if (mode === "team") {
            result.push({ key: `t:${teamId}`, label: teamBucket.team.name, level: 1, members: teamBucket.people, color: teamBucket.team.color });
          } else {
            result.push({ key: `t:${teamId}`, label: teamBucket.team.name, level: 1, members: teamBucket.people, color: teamBucket.team.color });
            for (const p of teamBucket.people) {
              result.push({ key: `p:${p.id}`, label: p.name, level: 2, members: [p], color: p.color });
            }
          }
        }
      }
    }

    if (unassigned.length) {
      result.push({ key: "d:__un", label: "Unassigned", level: 0, members: unassigned });
    }
    return result;
  }, [people, teamsById, mode]);

  function rowAvg(row: Row, weekIdx: number): number {
    if (row.members.length === 0) return 0;
    return (
      row.members.reduce((acc, p) => acc + weekLoad(tasks, p.id, weeks[weekIdx]), 0) /
      row.members.length
    );
  }

  const teamAvgOverall = useMemo(() => {
    if (people.length === 0) return 0;
    let total = 0;
    for (const p of people) {
      for (const w of weeks) total += weekLoad(tasks, p.id, w);
    }
    return total / (people.length * weeks.length);
  }, [people, tasks, weeks]);

  const overloaded = useMemo(
    () =>
      people.filter((p) => weeks.some((w) => weekLoad(tasks, p.id, w) > 100)).length,
    [people, weeks, tasks],
  );

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-4 py-2 border-b hairline">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setAnchor(addWeeks(anchorDate, -weeksCount).toISOString())}
            className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-ink hover:bg-paper-deep"
          >
            <ChevronLeft size={12} />
          </button>
          <span className="text-[12px] font-semibold numeric min-w-[120px] text-center lowercase">
            {format(weekStart, "MMM d")} — {format(addDays(weekStart, weeksCount * 7 - 1), "MMM d")}
          </span>
          <button
            onClick={() => setAnchor(addWeeks(anchorDate, weeksCount).toISOString())}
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
          <div className="w-px h-5 bg-[var(--color-rule)] mx-2" />
          <div className="flex items-center gap-0.5 border hairline bg-paper-deep p-0.5">
            {([4, 8, 12, 24] as const).map((w) => (
              <button
                key={w}
                onClick={() => setWeeksCount(w)}
                className={`h-6 px-2 text-[11px] font-semibold transition ${
                  weeksCount === w ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper hover:text-ink"
                }`}
              >
                {w}w
              </button>
            ))}
          </div>
          <div className="w-px h-5 bg-[var(--color-rule)] mx-2" />
          <div className="flex items-center gap-0.5 border hairline bg-paper-deep p-0.5">
            {(["dept", "team", "person"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`h-6 px-2.5 text-[11px] font-semibold transition lowercase ${
                  mode === m ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper hover:text-ink"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4 text-[12px]">
          <div>
            <span className="text-muted">avg: </span>
            <span className="numeric font-semibold text-ink">{Math.round(teamAvgOverall)}%</span>
          </div>
          <div>
            <span className="text-muted">over: </span>
            <span className={`numeric font-semibold ${overloaded > 0 ? "text-[var(--color-danger)]" : "text-[var(--color-ok)]"}`}>
              {overloaded}
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <div className="min-w-max">
          {/* Header */}
          <div className="sticky top-0 z-20 bg-paper border-b hairline flex">
            <div style={{ width: LEFT_W }} className="shrink-0 px-4 py-2 text-[10.5px] uppercase tracking-[0.14em] text-muted font-semibold">
              rollup · {mode}
            </div>
            {weeks.map((w, i) => (
              <div
                key={i}
                style={{ width: CELL_W }}
                className="shrink-0 py-2 text-center text-[10px] text-ink-soft font-medium border-l hairline-soft numeric"
              >
                W{format(w, "ww")}
              </div>
            ))}
          </div>

          {/* Rows */}
          {rows.map((row) => (
            <div key={row.key} className="flex border-b hairline-soft">
              <div
                style={{
                  width: LEFT_W,
                  height: ROW_H,
                  paddingLeft: 12 + row.level * 16,
                }}
                className={`shrink-0 flex items-center gap-2 border-r hairline-soft ${
                  row.level === 0 ? "bg-paper-deep/50" : row.level === 1 ? "bg-paper-deep/20" : ""
                }`}
              >
                {row.color && (
                  <span
                    className="h-2 w-2 shrink-0"
                    style={{ background: row.color }}
                  />
                )}
                <span
                  className={`text-[11.5px] truncate ${
                    row.level === 0 ? "font-bold uppercase tracking-wider text-ink"
                    : row.level === 1 ? "font-semibold text-ink-soft"
                    : "text-ink"
                  }`}
                >
                  {row.label}
                </span>
                <span className="text-[10px] text-muted ml-auto pr-2">· {row.members.length}</span>
              </div>
              {weeks.map((_, wi) => {
                const avg = rowAvg(row, wi);
                const isOver = avg > 100;
                return (
                  <div
                    key={wi}
                    style={{ width: CELL_W, height: ROW_H }}
                    className="shrink-0 border-l hairline-soft relative"
                  >
                    <div
                      className={`absolute inset-[2px] flex items-center justify-center text-[10.5px] font-semibold ${loadClass(avg)}`}
                      title={`${Math.round(avg)}% · ${row.members.length} people`}
                    >
                      {avg > 0 && (
                        <span>
                          {Math.round(avg)}
                          {isOver && <AlertTriangle size={9} className="inline ml-0.5" />}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="statusline">
        <span className="seg-bg">capacity</span>
        <span>{weeks.length}w · {rows.length} rows · mode:{mode}</span>
        <span className="ml-auto opacity-70">avg across {people.length} people / {teams.length} teams</span>
      </div>
    </div>
  );
}
