"use client";
import { hashTint } from "@/lib/colors";

/**
 * Tiny horizontal bar visualizing a task's date range within an outer reference range.
 */
export function MiniBar({
  start,
  end,
  rangeStart,
  rangeEnd,
  seed,
  width = 96,
  height = 6,
}: {
  start: Date;
  end: Date;
  rangeStart: Date;
  rangeEnd: Date;
  seed: string;
  width?: number;
  height?: number;
}) {
  const rs = rangeStart.getTime();
  const re = rangeEnd.getTime();
  const total = Math.max(1, re - rs);
  const ts = Math.max(rs, start.getTime());
  const te = Math.min(re, end.getTime());
  const left = Math.max(0, ((ts - rs) / total) * width);
  const w = Math.max(2, ((te - ts) / total) * width);
  const tint = hashTint(seed);
  return (
    <div
      className="relative rounded-full bg-paper-deep overflow-hidden"
      style={{ width, height }}
      title={`${start.toDateString()} → ${end.toDateString()}`}
    >
      <div
        className="absolute top-0 bottom-0 rounded-full"
        style={{ left, width: w, background: tint.fill, border: `1px solid ${tint.edge}` }}
      />
    </div>
  );
}
