"use client";
import { useState, useRef, useEffect } from "react";
import { TaskDTO } from "@/lib/types";
import { hashTint } from "@/lib/colors";
import { useStore } from "@/lib/store";

type Props = {
  tasks: TaskDTO[];
  weekStart: Date;
  weekEnd: Date;
  personId: string;
  totalLoad: number;
};

export function GridCell({ tasks, weekStart, weekEnd, personId, totalLoad }: Props) {
  const openTask = useStore((s) => s.openTask);
  const setNew = useStore((s) => s.setNewTaskOpen);
  const selectedIds = useStore((s) => s.selectedTaskIds);
  const toggleSel = useStore((s) => s.toggleSelectedTask);
  const anySelected = selectedIds.size > 0;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const visible = tasks.slice(0, 3);
  const extra = tasks.length - visible.length;

  function emptyClick() {
    setNew(true, {
      personId,
      startAt: weekStart.toISOString(),
      endAt: weekEnd.toISOString(),
    });
  }

  return (
    <div
      ref={ref}
      className="relative h-full w-full p-1"
    >
      {tasks.length === 0 ? (
        <button
          onClick={emptyClick}
          className="h-full w-full rounded-md hover:bg-paper-deep/60 transition"
          aria-label="Add task"
        />
      ) : (
        <button
          onClick={() => setOpen((o) => !o)}
          className="h-full w-full flex flex-col gap-0.5 rounded-md hover:bg-paper-deep/40 transition px-1 py-1"
          title={tasks.map((t) => t.title).join(", ") + ` · ${Math.round(totalLoad)}%`}
        >
          {visible.map((t) => {
            const seed = t.tags.find((x) => x.tag.kind === "project")?.tag.name || t.title;
            const tint = hashTint(seed);
            const sel = selectedIds.has(t.id);
            return (
              <div
                key={t.id}
                onClick={(e) => {
                  if (anySelected || e.shiftKey) {
                    e.stopPropagation();
                    toggleSel(t.id);
                  }
                }}
                className={`flex items-center gap-1 w-full text-left text-[10.5px] leading-tight rounded px-0.5 ${
                  sel ? "bg-accent/20 ring-1 ring-accent" : ""
                }`}
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ background: tint.ink }}
                />
                <span className="truncate" style={{ color: tint.ink }}>
                  {t.title}
                </span>
              </div>
            );
          })}
          {extra > 0 && (
            <span className="text-[10px] text-muted">+{extra}</span>
          )}
        </button>
      )}

      {open && tasks.length > 0 && (
        <div className="absolute z-30 top-full left-0 mt-1 w-[260px] rounded-lg border hairline bg-paper shadow-[0_10px_30px_-8px_rgba(28,25,20,0.25)] scale-in p-2">
          <div className="text-[11px] text-muted mb-1.5 px-1">
            Week load: <span className="numeric font-semibold text-ink">{Math.round(totalLoad)}%</span>
          </div>
          {tasks.map((t) => {
            const seed = t.tags.find((x) => x.tag.kind === "project")?.tag.name || t.title;
            const tint = hashTint(seed);
            const a = t.assignments.find((x) => x.personId === personId);
            return (
              <button
                key={t.id}
                onClick={() => { setOpen(false); openTask(t.id); }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-paper-deep text-left"
              >
                <span className="h-2 w-2 rounded-full shrink-0" style={{ background: tint.ink }} />
                <span className="flex-1 text-[12.5px] text-ink truncate">{t.title}</span>
                {a && <span className="text-[11px] numeric text-muted">{a.amount}%</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
