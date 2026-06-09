"use client";
import { useRef, useState, useTransition } from "react";
import { hashTint } from "@/lib/colors";
import type { TaskDTO } from "@/lib/types";
import { moveTask } from "@/app/actions";

export type TaskBarModel = {
  task: TaskDTO;
  displayRole?: string;
  displayAmount?: number;
  personIdContext?: string;
};

type Props = {
  bar: TaskBarModel;
  x: number;
  w: number;
  dayPx: number;
  totalDays: number;
  rowPersonIds?: string[];
  rowHeight: number;
  barHeight: number;
  onClick: () => void;
};

export function TaskBar({ bar, x, w, dayPx, onClick, rowHeight, barHeight, rowPersonIds, totalDays }: Props) {
  const { task } = bar;
  const firstProjectTag = task.tags.find((t) => t.tag.kind === "project")?.tag;
  const seed = firstProjectTag?.name || task.title;
  const tint = hashTint(seed);

  const barRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<null | {
    kind: "move" | "resize-l" | "resize-r";
    startX: number;
    startY: number;
    origX: number;
    origW: number;
    dx: number;
    dy: number;
  }>(null);
  const [, start] = useTransition();

  function onPointerDown(e: React.PointerEvent, kind: "move" | "resize-l" | "resize-r") {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ kind, startX: e.clientX, startY: e.clientY, origX: x, origW: w, dx: 0, dy: 0 });
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setDrag({ ...drag, dx, dy });
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!drag) return;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    const snap = (px: number) => Math.round(px / dayPx);
    const daysDelta = snap(drag.dx);
    const start0 = new Date(task.startAt);
    const end0 = new Date(task.endAt);
    let newStart = start0;
    let newEnd = end0;
    if (drag.kind === "move") {
      newStart = new Date(start0.getTime() + daysDelta * 86400000);
      newEnd = new Date(end0.getTime() + daysDelta * 86400000);
    } else if (drag.kind === "resize-l") {
      newStart = new Date(Math.min(start0.getTime() + daysDelta * 86400000, end0.getTime() - 86400000));
    } else if (drag.kind === "resize-r") {
      newEnd = new Date(Math.max(end0.getTime() + daysDelta * 86400000, start0.getTime() + 86400000));
    }
    let personIdNew: string | undefined;
    let personIdOld: string | undefined;
    if (drag.kind === "move" && rowPersonIds && rowPersonIds.length > 0 && bar.personIdContext) {
      const rowShift = Math.round(drag.dy / rowHeight);
      const curIdx = rowPersonIds.indexOf(bar.personIdContext);
      const newIdx = Math.max(0, Math.min(rowPersonIds.length - 1, curIdx + rowShift));
      if (newIdx !== curIdx) {
        personIdNew = rowPersonIds[newIdx];
        personIdOld = bar.personIdContext;
      }
    }

    const movedDays = daysDelta !== 0;
    const movedRow = !!personIdNew;
    setDrag(null);
    if (!movedDays && !movedRow && drag.kind === "move" && Math.abs(drag.dx) < 3 && Math.abs(drag.dy) < 3) {
      onClick();
      return;
    }
    start(async () => {
      await moveTask(task.id, {
        startAt: newStart.toISOString(),
        endAt: newEnd.toISOString(),
        personIdNew: personIdNew ?? null,
        personIdOld: personIdOld ?? null,
      });
    });
  }

  const visualX = x + (drag?.dx ?? 0);
  const visualW =
    drag?.kind === "resize-l"
      ? Math.max(dayPx, w - drag.dx)
      : drag?.kind === "resize-r"
      ? Math.max(dayPx, w + drag.dx)
      : w;
  const visualXEff = drag?.kind === "resize-l" ? x + drag.dx : visualX;
  const visualY = drag?.kind === "move" ? drag.dy : 0;
  void totalDays;

  const amt = bar.displayAmount;
  const bg = tint.fill;
  const ink = tint.ink;
  const edge = tint.edge;

  const isShort = visualW < 64;
  const isTiny = visualW < 28;

  return (
    <div
      ref={barRef}
      className={`task-bar group absolute flex items-center select-none cursor-grab active:cursor-grabbing ${
        drag ? "dragging z-30" : "z-10"
      }`}
      style={{
        left: visualXEff,
        top: (rowHeight - barHeight) / 2 + visualY,
        width: visualW,
        height: barHeight,
      }}
      onPointerDown={(e) => onPointerDown(e, "move")}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      title={`${task.title}${amt != null ? ` ${amt}%` : ""}\n${task.assignments
        .map((a) => `${a.person.name} — ${a.role} ${a.amount}%`)
        .join("\n")}${task.tags.length ? `\n#${task.tags.map((t) => t.tag.name).join(" #")}` : ""}`}
    >
      <div
        className="relative h-full w-full rounded-[5px] flex items-center overflow-hidden"
        style={{
          background: bg,
          border: `1px solid ${edge}`,
        }}
      >
        <span
          className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full shrink-0"
          style={{ background: ink }}
        />
        <div className="flex items-center gap-1.5 min-w-0 pl-1.5 pr-2 w-full">
          {!isTiny && task.priority && (
            <span
              className="mono text-[9.5px] font-semibold px-1 rounded shrink-0"
              style={{
                color:
                  task.priority === "P0"
                    ? "#fff"
                    : task.priority === "P1"
                    ? "#fff"
                    : ink,
                background:
                  task.priority === "P0"
                    ? "#E5484D"
                    : task.priority === "P1"
                    ? "#D97706"
                    : "transparent",
                border:
                  task.priority === "P2" || task.priority === "P3"
                    ? `1px solid ${edge}`
                    : "none",
              }}
            >
              {task.priority}
            </span>
          )}
          {!isTiny && (
            <span
              className="truncate text-[11.5px] font-medium tracking-tight"
              style={{ color: ink }}
            >
              {task.title}
            </span>
          )}
          <span className="flex-1" />
          {!isShort && task.storyPoints != null && task.storyPoints >= 0 && (
            <span
              className="mono text-[9.5px] font-semibold px-1 rounded shrink-0"
              style={{ color: ink, background: "rgba(0,0,0,0.06)" }}
            >
              {task.storyPoints}pt
            </span>
          )}
          {!isShort && amt != null && (
            <span
              className="mono text-[10px] font-medium whitespace-nowrap"
              style={{ color: ink, opacity: 0.75 }}
            >
              {amt}%
            </span>
          )}
        </div>
      </div>

      <div
        className="absolute left-[-3px] top-0 bottom-0 w-2 cursor-ew-resize opacity-0 group-hover:opacity-100"
        onPointerDown={(e) => onPointerDown(e, "resize-l")}
      >
        <div className="mx-auto my-auto h-full w-[2px] rounded-full bg-[var(--color-ink)]/30" />
      </div>
      <div
        className="absolute right-[-3px] top-0 bottom-0 w-2 cursor-ew-resize opacity-0 group-hover:opacity-100"
        onPointerDown={(e) => onPointerDown(e, "resize-r")}
      >
        <div className="mx-auto my-auto h-full w-[2px] rounded-full bg-[var(--color-ink)]/30" />
      </div>
    </div>
  );
}
