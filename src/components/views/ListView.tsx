"use client";
import { useMemo, useState } from "react";
import { ChevronRight, AlertCircle, Plus } from "lucide-react";
import { TaskDTO, PersonDTO, TagDTO } from "@/lib/types";
import { useStore } from "@/lib/store";
import { TaskRow } from "../ui/TaskRow";
import { Avatar } from "../ui/Avatar";

type GroupBy = "lead" | "status" | "flat";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  tags: TagDTO[];
};

export function ListView({ tasks, people, tags }: Props) {
  const openTask = useStore((s) => s.openTask);
  const setNew = useStore((s) => s.setNewTaskOpen);
  const setNewDefault = (d: { tagId?: string; personId?: string }) => setNew(true, d);
  const [groupBy, setGroupBy] = useState<GroupBy>("lead");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const rangeStart = useMemo(() => {
    if (tasks.length === 0) return new Date();
    return new Date(Math.min(...tasks.map((t) => new Date(t.startAt).getTime())));
  }, [tasks]);
  const rangeEnd = useMemo(() => {
    if (tasks.length === 0) return new Date();
    return new Date(Math.max(...tasks.map((t) => new Date(t.endAt).getTime())));
  }, [tasks]);

  const groups = useMemo(() => {
    const out: {
      id: string;
      label: string;
      tagId?: string;
      leadIds?: string[];
      tasks: TaskDTO[];
    }[] = [];

    if (groupBy === "flat") {
      out.push({ id: "all", label: "All tasks", tasks });
    } else if (groupBy === "status") {
      const order = ["TODO", "DOING", "DONE"];
      for (const s of order) {
        const list = tasks.filter((t) => t.status === s);
        if (list.length)
          out.push({
            id: s,
            label: s.charAt(0) + s.slice(1).toLowerCase(),
            tasks: list,
          });
      }
    } else {
      // by lead: group by any tag that has leads
      const leadTags = tags.filter((t) => t.leadIds.length > 0 || t.kind === "lead");
      for (const tg of leadTags) {
        const list = tasks.filter((t) => t.tags.some((x) => x.tagId === tg.id));
        if (list.length) {
          out.push({
            id: tg.id,
            label: tg.name,
            tagId: tg.id,
            leadIds: tg.leadIds,
            tasks: list,
          });
        }
      }
      const ungrouped = tasks.filter(
        (t) => !t.tags.some((x) => leadTags.some((lt) => lt.id === x.tagId)),
      );
      if (ungrouped.length)
        out.push({ id: "__other", label: "Other work", tasks: ungrouped });
    }
    const unassigned = tasks.filter((t) => t.assignments.length === 0);
    if (unassigned.length)
      out.push({ id: "__unassigned", label: "Unassigned", tasks: unassigned });
    return out;
  }, [tasks, tags, groupBy]);

  function toggle(id: string) {
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  return (
    <div className="h-full overflow-auto">
      <div className="px-4 py-3 flex items-center justify-between border-b hairline-soft">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setNew(true)}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-ink transition"
          >
            <Plus size={13} strokeWidth={2} />
            Add task
          </button>
          {groupBy === "lead" && (
            <button
              onClick={() => useStore.getState().setActiveView("admin")}
              className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-ink transition"
              title="Manage leads in Admin › Tags"
            >
              <Plus size={13} strokeWidth={2} />
              Add Lead
            </button>
          )}
        </div>
        <div className="inline-flex items-center gap-0.5 rounded-md border hairline p-0.5 bg-white/60">
          {(["lead", "status", "flat"] as GroupBy[]).map((g) => (
            <button
              key={g}
              onClick={() => setGroupBy(g)}
              className={[
                "h-6 px-2.5 text-[11px] rounded font-medium transition",
                groupBy === g ? "bg-ink text-paper" : "text-muted hover:text-ink",
              ].join(" ")}
            >
              {g === "lead" ? "By Lead" : g === "status" ? "By Status" : "Flat"}
            </button>
          ))}
        </div>
      </div>
      <div>
        {groups.map((g) => {
          const isCollapsed = collapsed.has(g.id);
          const isUnassigned = g.id === "__unassigned";
          const leads = (g.leadIds ?? [])
            .map((id) => personMap.get(id))
            .filter(Boolean) as PersonDTO[];
          return (
            <div key={g.id} className="group/g">
              <div className="w-full flex items-center gap-2 px-4 py-2 bg-paper-deep/40 border-b hairline-soft text-left">
                <button onClick={() => toggle(g.id)} className="inline-flex items-center gap-2 flex-1 min-w-0">
                  <ChevronRight
                    size={13}
                    strokeWidth={2}
                    className={`text-muted transition ${isCollapsed ? "" : "rotate-90"}`}
                  />
                  {isUnassigned && <AlertCircle size={13} className="text-[#B8503F]" />}
                  {leads.length > 0 && (
                    <div className="flex -space-x-1.5 shrink-0">
                      {leads.slice(0, 3).map((p) => (
                        <span key={p.id} className="ring-2 ring-paper-deep rounded-full">
                          <Avatar name={p.name} color={p.color} size={20} />
                        </span>
                      ))}
                      {leads.length > 3 && (
                        <span className="ring-2 ring-paper-deep h-5 w-5 rounded-full bg-paper-deep text-[9.5px] font-semibold text-muted inline-flex items-center justify-center">
                          +{leads.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                  <span className="text-[13px] font-semibold text-ink truncate">{g.label}</span>
                  {leads.length > 0 && (
                    <span className="text-[11.5px] text-muted truncate">
                      led by{" "}
                      <span className="text-ink-soft">
                        {leads.map((p) => p.name).join(", ")}
                      </span>
                    </span>
                  )}
                  <span className="ml-auto text-[11.5px] text-muted numeric shrink-0">
                    {g.tasks.length} {g.tasks.length === 1 ? "task" : "tasks"}
                  </span>
                </button>
                {g.tagId && (
                  <button
                    onClick={() => setNewDefault({ tagId: g.tagId! })}
                    title={`Add a task under ${g.label}`}
                    className="ml-1 h-6 w-6 inline-flex items-center justify-center rounded-md text-muted hover:text-accent hover:bg-accent/10 transition opacity-0 group-hover/g:opacity-100"
                  >
                    <Plus size={13} strokeWidth={2} />
                  </button>
                )}
              </div>
              {!isCollapsed &&
                g.tasks.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    rangeStart={rangeStart}
                    rangeEnd={rangeEnd}
                    onOpen={() => openTask(t.id)}
                    orderedIds={g.tasks.map((x) => x.id)}
                  />
                ))}
            </div>
          );
        })}
        {groups.length === 0 && (
          <div className="p-12 text-center text-muted text-[13px]">No tasks match.</div>
        )}
      </div>
    </div>
  );
}
