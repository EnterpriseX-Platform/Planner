"use client";
import { Modal } from "./ui/Modal";
import { useStore } from "@/lib/store";

const SHORTCUTS: { group: string; items: { keys: string[]; label: string }[] }[] = [
  {
    group: "General",
    items: [
      { keys: ["⌘", "K"], label: "Open command palette" },
      { keys: ["/"], label: "Focus search" },
      { keys: ["Shift", "?"], label: "Show this help" },
      { keys: ["Esc"], label: "Close open modal or drawer" },
    ],
  },
  {
    group: "Create",
    items: [{ keys: ["N"], label: "New task" }],
  },
  {
    group: "Navigate (press G then…)",
    items: [
      { keys: ["G", "D"], label: "Go to Dashboard" },
      { keys: ["G", "L"], label: "Go to List" },
      { keys: ["G", "G"], label: "Go to Grid" },
      { keys: ["G", "T"], label: "Go to Timeline" },
      { keys: ["G", "C"], label: "Go to Calendar" },
      { keys: ["G", "W"], label: "Go to Workload" },
      { keys: ["G", "A"], label: "Go to Activity" },
    ],
  },
];

export function ShortcutsHelp() {
  const helpOpen = useStore((s) => s.helpOpen);
  const setHelpOpen = useStore((s) => s.setHelpOpen);
  return (
    <Modal open={helpOpen} onClose={() => setHelpOpen(false)} eyebrow="Help" title="Keyboard shortcuts" width="max-w-lg">
      <div className="space-y-5">
        {SHORTCUTS.map((g) => (
          <div key={g.group}>
            <div className="text-[10.5px] uppercase tracking-wider font-semibold text-muted mb-2">
              {g.group}
            </div>
            <div className="space-y-1.5">
              {g.items.map((it) => (
                <div key={it.label} className="flex items-center justify-between text-[13px]">
                  <span className="text-ink">{it.label}</span>
                  <span className="inline-flex items-center gap-1">
                    {it.keys.map((k, i) => (
                      <kbd
                        key={i}
                        className="mono text-[10.5px] text-muted border hairline rounded bg-paper-deep px-1.5 py-0.5"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
