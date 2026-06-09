"use client";
import { useEffect, useState } from "react";
import { CommandIcon, X } from "lucide-react";

const KEY = "planner-shortcut-hint-dismissed";

export function ShortcutHintToast() {
  const [show, setShow] = useState<boolean | null>(null);
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(KEY) === "1";
    } catch {}
    if (dismissed) {
      setShow(false);
      return;
    }
    setShow(true);
    const id = window.setTimeout(() => setShow(false), 5000);
    return () => window.clearTimeout(id);
  }, []);
  if (!show) return null;
  return (
    <div className="pointer-events-auto fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-md border hairline bg-paper px-2.5 py-1.5 text-[12px] text-ink shadow-sm">
      <span className="text-muted">Press</span>
      <kbd className="mono text-[10.5px] text-muted border hairline rounded bg-paper-deep px-1.5 py-0.5 inline-flex items-center gap-0.5">
        <CommandIcon size={9} />K
      </kbd>
      <span className="text-muted">to open command palette</span>
      <button
        onClick={() => {
          try {
            localStorage.setItem(KEY, "1");
          } catch {}
          setShow(false);
        }}
        className="ml-1 text-muted hover:text-ink"
        aria-label="Dismiss"
      >
        <X size={12} />
      </button>
    </div>
  );
}
