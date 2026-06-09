"use client";
import { avatarTint, initials } from "@/lib/colors";

export function Avatar({
  name,
  color,
  size = 24,
}: {
  name: string;
  color?: string | null;
  size?: number;
  ring?: boolean;
}) {
  const t = avatarTint(name);
  const bg = color || t.fill;
  const fg = t.ink;
  return (
    <span
      className="inline-flex items-center justify-center rounded-full shrink-0 select-none font-semibold"
      style={{
        width: size,
        height: size,
        background: bg,
        color: fg,
        fontSize: size * 0.42,
        letterSpacing: "-0.01em",
        lineHeight: 1,
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)",
      }}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
