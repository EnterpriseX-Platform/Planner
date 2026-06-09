"use client";
import { useMemo } from "react";
import { addDays, addWeeks, differenceInCalendarDays, format, startOfWeek, formatDistanceToNow } from "date-fns";
import { CalendarDays, Coffee } from "lucide-react";
import type { TaskDTO, PersonDTO, TeamDTO, TimeOffDTO } from "@/lib/types";
import { useStore } from "@/lib/store";
import { Avatar } from "../ui/Avatar";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  teams: TeamDTO[];
  timeOffs: TimeOffDTO[];
  currentUserId: string;
  workspaceId: string;
};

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

export function MeView({ tasks, people, teams, timeOffs }: Props) {
  const openTask = useStore((s) => s.openTask);

  // For demo: pick first person (in a real app we'd lookup by linked User)
  const me = people[0] ?? null;
  const myTeam = me?.teamId ? teams.find((t) => t.id === me.teamId) ?? null : null;

  const today = useMemo(() => new Date(), []);
  const thisWeekStart = useMemo(() => startOfWeek(today, { weekStartsOn: 1 }), [today]);

  const weeks = useMemo(
    () => Array.from({ length: 8 }, (_, i) => addWeeks(thisWeekStart, i)),
    [thisWeekStart],
  );

  const myTasks = useMemo(() => {
    if (!me) return [];
    return tasks
      .filter((t) => t.assignments.some((a) => a.personId === me.id))
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  }, [tasks, me]);

  const myTimeOffs = useMemo(() => {
    if (!me) return [];
    return timeOffs
      .filter((to) => to.personId === me.id && new Date(to.endAt) >= today)
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  }, [timeOffs, me, today]);

  const upcoming = useMemo(() => {
    return myTasks.filter((t) => new Date(t.endAt) >= today).slice(0, 12);
  }, [myTasks, today]);

  if (!me) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-muted text-[12px]">
          <div>No linked person found.</div>
        </div>
      </div>
    );
  }

  const thisWeekLoad = weekLoad(tasks, me.id, thisWeekStart);
  const nextWeekLoad = weekLoad(tasks, me.id, addWeeks(thisWeekStart, 1));

  return (
    <div className="h-full overflow-y-auto">
      {/* Header */}
      <div className="border-b hairline px-5 py-4 bg-paper-deep/40">
        <div className="flex items-center gap-3">
          <Avatar name={me.name} color={me.color} size={44} />
          <div className="flex-1">
            <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted">$ whoami</div>
            <h1 className="text-[22px] font-bold text-ink leading-tight">{me.name}</h1>
            <div className="text-[11.5px] text-muted mt-0.5">
              {myTeam ? <><span>{myTeam.name}</span> · <span>{myTeam.departmentName}</span></> : "no team"}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-5">
        {/* Load snapshot */}
        <div className="lg:col-span-1 space-y-4">
          <div className="border hairline bg-paper-deep p-4">
            <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted mb-2">// this week</div>
            <div className="text-[40px] font-bold leading-none text-accent">
              {Math.round(thisWeekLoad)}<span className="text-[20px] text-muted-soft">%</span>
            </div>
            <div className="text-[11px] text-muted mt-1">load · {myTasks.filter((t) => {
              const end = addDays(thisWeekStart, 6);
              return new Date(t.startAt) <= end && new Date(t.endAt) >= thisWeekStart;
            }).length} active tasks</div>
          </div>
          <div className="border hairline bg-paper-deep p-4">
            <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted mb-2">// next week</div>
            <div className="text-[40px] font-bold leading-none text-ink">
              {Math.round(nextWeekLoad)}<span className="text-[20px] text-muted-soft">%</span>
            </div>
            <div className="text-[11px] text-muted mt-1">load</div>
          </div>
        </div>

        {/* Upcoming tasks + week mini-chart */}
        <div className="lg:col-span-2 space-y-4">
          <div className="border hairline bg-paper-deep p-4">
            <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted mb-2">// load · next 8w</div>
            <div className="flex items-end gap-1 h-[100px]">
              {weeks.map((w, i) => {
                const load = weekLoad(tasks, me.id, w);
                const h = Math.min(100, load);
                const over = load > 100;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1">
                    <span className="text-[9.5px] text-muted numeric">{Math.round(load)}</span>
                    <div
                      className={`w-full transition ${over ? "bg-[var(--color-danger)]" : load > 80 ? "bg-[var(--color-warn)]" : "bg-[var(--color-accent)]"}`}
                      style={{ height: `${h}%` }}
                    />
                    <span className="text-[9.5px] text-muted-soft numeric">W{format(w, "ww")}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border hairline bg-paper-deep p-4">
            <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted mb-2 flex items-center justify-between">
              <span>// upcoming assignments</span>
              <span className="text-accent">{upcoming.length}</span>
            </div>
            {upcoming.length === 0 ? (
              <div className="text-[12px] text-muted py-8 text-center">~ nothing upcoming ~</div>
            ) : (
              <ul className="divide-y divide-[var(--color-rule-soft)]">
                {upcoming.map((t) => {
                  const a = t.assignments.find((x) => x.personId === me.id);
                  return (
                    <li key={t.id}>
                      <button
                        onClick={() => openTask(t.id)}
                        className="w-full px-0 py-2 flex items-baseline gap-3 text-left hover:bg-paper transition"
                      >
                        <span className="w-[70px] text-[10.5px] text-muted shrink-0 numeric">
                          {format(new Date(t.startAt), "MMM d")}
                        </span>
                        <span className="flex-1 text-[12.5px] text-ink truncate">{t.title}</span>
                        <span className="text-[11px] text-accent numeric">{a?.amount}%</span>
                        <span className="text-[10.5px] text-muted w-[80px] text-right numeric">
                          {formatDistanceToNow(new Date(t.startAt), { addSuffix: true })}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {myTimeOffs.length > 0 && (
            <div className="border hairline bg-paper-deep p-4">
              <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted mb-2 flex items-center gap-2">
                <Coffee size={11} /> // time-off
              </div>
              <ul className="space-y-1">
                {myTimeOffs.map((to) => (
                  <li key={to.id} className="text-[12px] text-ink-soft flex items-center gap-3">
                    <CalendarDays size={11} className="text-muted" />
                    <span>{format(new Date(to.startAt), "MMM d")} → {format(new Date(to.endAt), "MMM d")}</span>
                    <span className="text-[10.5px] text-muted uppercase tracking-wider">{to.type}</span>
                    {to.note && <span className="text-muted-soft italic">&ldquo;{to.note}&rdquo;</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="statusline">
        <span className="seg-bg">me</span>
        <span>{me.name}</span>
        <span>· {myTasks.length} tasks total</span>
        <span className="ml-auto opacity-70">click task to open · demo maps first person</span>
      </div>
    </div>
  );
}
