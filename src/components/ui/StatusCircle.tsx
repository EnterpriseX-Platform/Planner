"use client";
import { Check } from "lucide-react";

type Status = "TODO" | "DOING" | "DONE";

const NEXT: Record<Status, Status> = { TODO: "DOING", DOING: "DONE", DONE: "TODO" };

export function StatusCircle({
  status,
  size = 18,
  onChange,
}: {
  status: string;
  size?: number;
  onChange?: (s: Status) => void;
}) {
  const s = (["TODO", "DOING", "DONE"].includes(status) ? status : "TODO") as Status;
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onChange?.(NEXT[s]);
      }}
      className="inline-flex items-center justify-center shrink-0 rounded-full transition hover:scale-110"
      style={{ width: size, height: size }}
      aria-label={`Status: ${s}`}
      title={`Status: ${s.toLowerCase()}`}
    >
      {s === "TODO" && (
        <span
          className="block rounded-full border-[1.5px] border-muted-soft"
          style={{ width: size, height: size }}
        />
      )}
      {s === "DOING" && (
        <span
          className="block rounded-full border-[1.5px] border-[#D9A23A] relative overflow-hidden"
          style={{ width: size, height: size }}
        >
          <span
            className="absolute left-0 top-0 bottom-0 bg-[#D9A23A]"
            style={{ width: size / 2 }}
          />
        </span>
      )}
      {s === "DONE" && (
        <span
          className="inline-flex items-center justify-center rounded-full bg-[#7AA27A] text-white"
          style={{ width: size, height: size }}
        >
          <Check size={Math.floor(size * 0.65)} strokeWidth={2.6} />
        </span>
      )}
    </button>
  );
}
