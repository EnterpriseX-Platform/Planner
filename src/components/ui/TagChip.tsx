"use client";
import { X } from "lucide-react";
import { hashTint, withAlpha } from "@/lib/colors";

type Props = {
  name: string;
  color?: string | null;
  kind?: string | null;
  onRemove?: () => void;
  onClick?: () => void;
  selected?: boolean;
  size?: "sm" | "xs";
};

export function TagChip({ name, color, kind, onRemove, onClick, selected, size = "sm" }: Props) {
  const tint = hashTint(name);
  const dot = color || tint.ink;
  const activeBg = tint.fill;
  const activeInk = tint.ink;

  return (
    <span
      onClick={onClick}
      className={[
        "inline-flex items-center gap-1.5 rounded-full border transition font-medium",
        size === "xs" ? "px-2 h-[22px] text-[11px]" : "px-2.5 h-[26px] text-[12px]",
        onClick ? "cursor-pointer" : "",
      ].join(" ")}
      style={{
        background: selected ? activeBg : "var(--color-paper-deep)",
        color: selected ? activeInk : "var(--color-ink-soft)",
        borderColor: selected ? withAlpha(activeInk, 0.22) : "var(--color-rule)",
      }}
      title={kind ?? undefined}
    >
      <span
        className="inline-block h-[7px] w-[7px] rounded-full shrink-0"
        style={{ background: dot }}
      />
      <span className="tracking-[-0.005em]">{name}</span>
      {onRemove && (
        <button
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          className="opacity-60 hover:opacity-100 -mr-0.5 rounded-full"
          aria-label="Remove"
        >
          <X size={11} />
        </button>
      )}
    </span>
  );
}
