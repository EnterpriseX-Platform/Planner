"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { LogOut, User, Activity, Keyboard, Download } from "lucide-react";
import { signOutAction } from "@/app/actions";
import { useStore } from "@/lib/store";
import type { SessionUserDTO } from "@/lib/types";

type Props = {
  user: SessionUserDTO;
  role: string;
};

function initials(name: string | null, email: string): string {
  const base = (name || email).trim();
  const parts = base.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export function UserMenu({ user, role }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [isPending, startTransition] = useTransition();
  const setActiveView = useStore((s) => s.setActiveView);
  const setHelpOpen = useStore((s) => s.setHelpOpen);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  function signOut() {
    startTransition(async () => {
      await signOutAction();
    });
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="h-7 w-7 inline-flex items-center justify-center rounded-full text-[10.5px] font-semibold bg-accent-soft text-accent-ink border hairline hover:opacity-90 transition"
        title={user.email}
      >
        {initials(user.name, user.email)}
      </button>
      {open && (
        <div className="absolute right-0 top-[34px] z-50 min-w-[220px] rounded-md border hairline bg-paper shadow-sm">
          <div className="px-3 py-2 border-b hairline">
            <div className="text-[12.5px] font-medium text-ink truncate">
              {user.name || user.email}
            </div>
            <div className="text-[11px] text-muted truncate">{user.email}</div>
            <div className="mt-1 inline-flex items-center gap-1 text-[10px] mono uppercase tracking-wider text-accent-ink bg-accent-soft px-1.5 py-0.5 rounded">
              {role}
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-ink hover:bg-paper-deep transition"
          >
            <User size={12} strokeWidth={1.8} />
            Account settings
          </button>
          <button
            onClick={() => {
              setActiveView("activity");
              setOpen(false);
            }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-ink hover:bg-paper-deep transition"
          >
            <Activity size={12} strokeWidth={1.8} />
            Activity log
          </button>
          <button
            onClick={() => {
              setHelpOpen(true);
              setOpen(false);
            }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-ink hover:bg-paper-deep transition"
          >
            <Keyboard size={12} strokeWidth={1.8} />
            Keyboard shortcuts
          </button>
          <a
            href="./api/export/tasks"
            onClick={() => setOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-ink hover:bg-paper-deep transition"
          >
            <Download size={12} strokeWidth={1.8} />
            Export tasks (CSV)
          </a>
          <button
            disabled={isPending}
            onClick={signOut}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-[#8E3A3A] hover:bg-paper-deep transition disabled:opacity-50"
          >
            <LogOut size={12} strokeWidth={1.8} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
