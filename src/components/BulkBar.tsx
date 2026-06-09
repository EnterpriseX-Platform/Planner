"use client";
import { useState, useTransition } from "react";
import { useStore } from "@/lib/store";
import { TaskDTO, TagDTO } from "@/lib/types";
import {
  bulkUpdateStatus,
  bulkAddTag,
  bulkShiftDays,
  bulkDelete,
  restoreTaskStatuses,
  restoreTaskDates,
  restoreTaskSnapshot,
  bulkRemoveTag,
} from "@/app/actions";
import { X, Trash2 } from "lucide-react";

type Props = {
  tasks: TaskDTO[];
  tags: TagDTO[];
};

export function BulkBar({ tasks, tags }: Props) {
  const selected = useStore((s) => s.selectedTaskIds);
  const clear = useStore((s) => s.clearSelectedTasks);
  const pushUndo = useStore((s) => s.pushUndo);
  const pushToast = useStore((s) => s.pushToast);
  const [shift, setShift] = useState(1);
  const [isPending, start] = useTransition();
  const [statusOpen, setStatusOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);

  if (selected.size === 0) return null;
  const ids = Array.from(selected).filter((id) => tasks.some((t) => t.id === id));
  if (ids.length === 0) return null;

  function doStatus(status: string) {
    setStatusOpen(false);
    start(async () => {
      const { before } = await bulkUpdateStatus(ids, status);
      pushToast({
        label: `Set ${ids.length} task${ids.length === 1 ? "" : "s"} to ${status}`,
        undo: async () => {
          await restoreTaskStatuses(before);
        },
      });
      pushUndo({
        label: `Set status`,
        undo: async () => {
          await restoreTaskStatuses(before);
        },
      });
      clear();
    });
  }

  function doTag(tagId: string) {
    setTagOpen(false);
    start(async () => {
      const { added } = await bulkAddTag(ids, tagId);
      pushToast({
        label: `Tagged ${added.length} task${added.length === 1 ? "" : "s"}`,
        undo: async () => {
          if (added.length) await bulkRemoveTag(added, tagId);
        },
      });
      pushUndo({
        label: `Add tag`,
        undo: async () => {
          if (added.length) await bulkRemoveTag(added, tagId);
        },
      });
      clear();
    });
  }

  function doShift() {
    if (!shift) return;
    start(async () => {
      const { before } = await bulkShiftDays(ids, shift);
      pushToast({
        label: `Shifted ${ids.length} task${ids.length === 1 ? "" : "s"} ${shift > 0 ? "+" : ""}${shift}d`,
        undo: async () => {
          await restoreTaskDates(before);
        },
      });
      pushUndo({
        label: `Shift ${shift}d`,
        undo: async () => {
          await restoreTaskDates(before);
        },
      });
      clear();
    });
  }

  function doDelete() {
    if (!confirm(`Delete ${ids.length} task${ids.length === 1 ? "" : "s"}?`)) return;
    start(async () => {
      const { snapshots } = await bulkDelete(ids);
      pushToast({
        label: `Deleted ${snapshots.length} task${snapshots.length === 1 ? "" : "s"}`,
        undo: async () => {
          for (const s of snapshots) await restoreTaskSnapshot(s);
        },
      });
      pushUndo({
        label: `Delete`,
        undo: async () => {
          for (const s of snapshots) await restoreTaskSnapshot(s);
        },
      });
      clear();
    });
  }

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-ink text-paper px-3 py-1.5 shadow-lg text-[12px]">
      <span className="font-semibold numeric pl-1">{ids.length} selected</span>
      <button
        onClick={clear}
        className="h-6 w-6 inline-flex items-center justify-center rounded-full text-paper/70 hover:text-paper hover:bg-paper/10"
        aria-label="Clear"
      >
        <X size={13} />
      </button>
      <span className="h-4 w-px bg-paper/20" />

      <div className="relative">
        <button
          onClick={() => setStatusOpen((o) => !o)}
          disabled={isPending}
          className="px-2.5 h-7 rounded-full hover:bg-paper/10"
        >
          Status
        </button>
        {statusOpen && (
          <div className="absolute bottom-full mb-1 left-0 rounded-md border border-paper/20 bg-ink p-1 min-w-[120px]">
            {(["TODO", "DOING", "DONE"] as const).map((s) => (
              <button
                key={s}
                onClick={() => doStatus(s)}
                className="block w-full text-left px-2 py-1 rounded hover:bg-paper/10"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          onClick={() => setTagOpen((o) => !o)}
          disabled={isPending || tags.length === 0}
          className="px-2.5 h-7 rounded-full hover:bg-paper/10 disabled:opacity-40"
        >
          Tag
        </button>
        {tagOpen && (
          <div className="absolute bottom-full mb-1 left-0 rounded-md border border-paper/20 bg-ink p-1 min-w-[160px] max-h-[200px] overflow-auto">
            {tags.map((t) => (
              <button
                key={t.id}
                onClick={() => doTag(t.id)}
                className="block w-full text-left px-2 py-1 rounded hover:bg-paper/10 truncate"
              >
                {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="inline-flex items-center gap-1 pl-1">
        <input
          type="number"
          value={shift}
          onChange={(e) => setShift(Number(e.target.value) || 0)}
          className="w-12 h-7 rounded bg-paper/10 text-paper text-center numeric focus:outline-none focus:bg-paper/15"
        />
        <button
          onClick={doShift}
          disabled={isPending}
          className="px-2.5 h-7 rounded-full hover:bg-paper/10"
        >
          Shift d
        </button>
      </div>

      <button
        onClick={doDelete}
        disabled={isPending}
        className="px-2.5 h-7 rounded-full hover:bg-[#8E3A3A]/50 inline-flex items-center gap-1"
      >
        <Trash2 size={12} /> Delete
      </button>
    </div>
  );
}
