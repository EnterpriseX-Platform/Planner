"use client";
import { useEffect } from "react";
import { useStore } from "@/lib/store";

export function UndoToasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((t) =>
      window.setTimeout(() => dismiss(t.id), 4000),
    );
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [toasts, dismiss]);

  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed top-4 right-4 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto rounded-md bg-ink text-paper text-[12.5px] px-3 py-2 shadow-lg flex items-center gap-3 min-w-[220px]"
        >
          <span className="flex-1">{t.label}</span>
          {t.undo && (
            <button
              onClick={() => {
                Promise.resolve(t.undo!()).catch(() => {});
                dismiss(t.id);
              }}
              className="text-accent hover:underline font-semibold"
            >
              Undo
            </button>
          )}
          <button
            onClick={() => dismiss(t.id)}
            className="text-paper/60 hover:text-paper"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
