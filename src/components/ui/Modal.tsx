"use client";
import { X } from "lucide-react";
import { useEffect } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
};

export function Modal({ open, onClose, title, eyebrow, children, footer, width = "max-w-xl" }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 fade-in"
      style={{ background: "rgba(10,10,10,0.5)", backdropFilter: "blur(4px)" }}
      onMouseDown={onClose}
    >
      <div
        className={`mt-[7vh] w-full ${width} rounded-lg bg-paper border hairline overflow-hidden scale-in`}
        style={{ boxShadow: "0 1px 2px rgba(0,0,0,0.05), 0 10px 40px -10px rgba(0,0,0,0.25)" }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="relative px-5 pt-4 pb-3 border-b hairline">
          {eyebrow && (
            <div className="mono text-[10.5px] text-muted mb-0.5 tracking-tight">{eyebrow}</div>
          )}
          <h2 className="text-[15px] font-semibold text-ink pr-10 tracking-tight">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-paper-deep transition"
          >
            <X size={14} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-1.5 px-5 py-3 border-t hairline bg-paper-deep">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
