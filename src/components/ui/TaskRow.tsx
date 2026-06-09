"use client";
import { useTransition } from "react";
import { format } from "date-fns";
import { Pencil, Trash2 } from "lucide-react";
import { TaskDTO } from "@/lib/types";
import { Avatar } from "./Avatar";
import { TagChip } from "./TagChip";
import { StatusCircle } from "./StatusCircle";
import { MiniBar } from "./MiniBar";
import { deleteTask, updateTask, getTaskSnapshot, restoreTaskSnapshot } from "@/app/actions";
import { useStore } from "@/lib/store";

type Props = {
  task: TaskDTO;
  rangeStart: Date;
  rangeEnd: Date;
  onOpen: () => void;
  orderedIds?: string[];
};

export function TaskRow({ task, rangeStart, rangeEnd, onOpen, orderedIds }: Props) {
  const selectedTaskIds = useStore((s) => s.selectedTaskIds);
  const toggleSel = useStore((s) => s.toggleSelectedTask);
  const rangeSel = useStore((s) => s.selectTaskRange);
  const isSelected = selectedTaskIds.has(task.id);
  const anySelected = selectedTaskIds.size > 0;
  const [, start] = useTransition();
  const startDate = new Date(task.startAt);
  const endDate = new Date(task.endAt);
  const seed = task.tags.find((t) => t.tag.kind === "project")?.tag.name || task.title;

  const visibleAvatars = task.assignments.slice(0, 3);
  const extra = task.assignments.length - visibleAvatars.length;

  function cycleStatus(next: "TODO" | "DOING" | "DONE") {
    start(async () => {
      await updateTask(task.id, {
        title: task.title,
        description: task.description,
        startAt: task.startAt,
        endAt: task.endAt,
        color: task.color,
        parentId: task.parentId,
        status: next,
        assignments: task.assignments.map((a) => ({ personId: a.personId, role: a.role, amount: a.amount })),
        tagIds: task.tags.map((t) => t.tagId),
        storyPoints: task.storyPoints ?? null,
        complexity: task.complexity ?? null,
        priority: task.priority ?? null,
        estimateHours: task.estimateHours ?? null,
        progress: task.progress ?? 0,
        planeIssueUrl: task.planeIssueUrl ?? null,
      });
    });
  }

  function onDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm(`Delete "${task.title}"?`)) return;
    start(async () => {
      const snap = await getTaskSnapshot(task.id);
      await deleteTask(task.id);
      if (snap) {
        const undo = async () => { await restoreTaskSnapshot(snap); };
        const store = useStore.getState();
        store.pushUndo({ label: `Delete ${task.title}`, undo });
        store.pushToast({ label: `Deleted ${task.title}`, undo });
      }
    });
  }

  function onRowClick(e: React.MouseEvent) {
    if (anySelected) {
      e.stopPropagation();
      if (e.shiftKey && orderedIds) rangeSel(orderedIds, task.id);
      else toggleSel(task.id);
      return;
    }
    onOpen();
  }

  return (
    <div
      onClick={onRowClick}
      className={`group flex items-center gap-3 px-4 py-2 border-b hairline-soft hover:bg-paper-deep/50 cursor-pointer transition ${
        isSelected ? "bg-accent/10" : ""
      }`}
    >
      <label
        onClick={(e) => e.stopPropagation()}
        className={`shrink-0 ${isSelected || anySelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"} transition`}
      >
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => {
            const ne = e.nativeEvent as MouseEvent;
            if (ne.shiftKey && orderedIds) rangeSel(orderedIds, task.id);
            else toggleSel(task.id);
          }}
          className="accent-[var(--color-accent)] h-3.5 w-3.5"
        />
      </label>
      <StatusCircle status={task.status} onChange={cycleStatus} />
      <div className="flex-1 min-w-0 flex items-center gap-3">
        <span className="text-[13.5px] font-semibold text-ink truncate">{task.title}</span>
        {task.priority && (
          <span
            className={`mono text-[10px] font-semibold px-1.5 rounded shrink-0 ${
              task.priority === "P0"
                ? "bg-[#E5484D] text-white"
                : task.priority === "P1"
                ? "bg-[#D97706] text-white"
                : "border hairline text-muted"
            }`}
          >
            {task.priority}
          </span>
        )}
        {task.storyPoints != null && task.storyPoints >= 0 && (
          <span className="mono text-[10px] font-semibold px-1.5 rounded border hairline text-muted shrink-0">
            {task.storyPoints}pt
          </span>
        )}
        <div className="flex flex-wrap gap-1">
          {task.tags.slice(0, 3).map((t) => (
            <TagChip key={t.tagId} name={t.tag.name} color={t.tag.color} kind={t.tag.kind} size="xs" />
          ))}
          {task.tags.length > 3 && (
            <span className="text-[11px] text-muted">+{task.tags.length - 3}</span>
          )}
        </div>
      </div>
      <div className="hidden md:flex items-center gap-1.5 shrink-0">
        {visibleAvatars.map((a) => (
          <Avatar key={a.id} name={a.person.name} color={a.person.color} size={22} />
        ))}
        {extra > 0 && (
          <span className="h-[22px] min-w-[22px] px-1.5 rounded-full bg-paper-deep text-muted text-[10.5px] font-semibold inline-flex items-center justify-center">
            +{extra}
          </span>
        )}
        {task.assignments.length === 0 && (
          <span className="text-[11px] text-muted italic">unassigned</span>
        )}
      </div>
      <div className="hidden lg:flex items-center gap-2 shrink-0 w-[200px] justify-end">
        <span className="text-[11.5px] text-muted numeric whitespace-nowrap">
          {format(startDate, "MMM d")} – {format(endDate, "MMM d")}
        </span>
        <MiniBar
          start={startDate}
          end={endDate}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          seed={seed}
        />
      </div>
      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition shrink-0">
        <button
          onClick={(e) => { e.stopPropagation(); onOpen(); }}
          className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-paper-deep"
          aria-label="Edit"
        >
          <Pencil size={12} strokeWidth={1.8} />
        </button>
        <button
          onClick={onDelete}
          className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-[#8E3A3A] hover:bg-[#F2CEC9]/50"
          aria-label="Delete"
        >
          <Trash2 size={12} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
