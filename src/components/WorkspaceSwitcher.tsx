"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronsUpDown, Check, Plus } from "lucide-react";
import { createWorkspace, switchWorkspace } from "@/app/actions";
import type { WorkspaceDTO } from "@/lib/types";

type Props = {
  current: WorkspaceDTO;
  all: WorkspaceDTO[];
};

export function WorkspaceSwitcher({ current, all }: Props) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  function pick(id: string) {
    if (id === current.id) {
      setOpen(false);
      return;
    }
    startTransition(async () => {
      await switchWorkspace(id);
      router.refresh();
      setOpen(false);
    });
  }

  function submitCreate() {
    const n = name.trim();
    if (!n) return;
    startTransition(async () => {
      await createWorkspace(n);
      router.refresh();
      setOpen(false);
      setCreating(false);
      setName("");
    });
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="h-7 inline-flex items-center gap-1.5 px-2 rounded-md border hairline text-[12.5px] text-ink hover:bg-paper-deep transition"
        title="Switch workspace"
      >
        <span className="font-medium truncate max-w-[160px]">{current.name}</span>
        <span className="mono text-[10px] text-muted uppercase">{current.role}</span>
        <ChevronsUpDown size={11} strokeWidth={1.8} className="text-muted" />
      </button>
      {open && (
        <div className="absolute left-0 top-[34px] z-50 min-w-[240px] rounded-md border hairline bg-paper shadow-sm">
          <div className="px-2 py-1.5 text-[10px] uppercase tracking-wider font-semibold text-muted">
            Workspaces
          </div>
          <div className="max-h-[260px] overflow-y-auto">
            {all.map((w) => {
              const active = w.id === current.id;
              return (
                <button
                  key={w.id}
                  onClick={() => pick(w.id)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-[12.5px] hover:bg-paper-deep transition"
                >
                  <div className="flex-1 text-left">
                    <div className={active ? "text-ink font-medium" : "text-ink"}>
                      {w.name}
                    </div>
                    <div className="text-[10px] text-muted mono">
                      {w.slug} · {w.role.toLowerCase()}
                    </div>
                  </div>
                  {active && <Check size={12} strokeWidth={2} className="text-accent" />}
                </button>
              );
            })}
          </div>
          <div className="border-t hairline">
            {creating ? (
              <div className="p-2 flex items-center gap-1.5">
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Workspace name…"
                  className="flex-1 h-7 px-2 rounded-md border hairline bg-paper text-[12.5px] focus:outline-none focus:border-accent"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitCreate();
                    if (e.key === "Escape") setCreating(false);
                  }}
                />
                <button
                  disabled={isPending || !name.trim()}
                  onClick={submitCreate}
                  className="h-7 px-2 rounded-md bg-ink text-paper text-[12px] font-medium hover:opacity-90 disabled:opacity-50"
                >
                  Create
                </button>
              </div>
            ) : (
              <button
                onClick={() => setCreating(true)}
                className="w-full flex items-center gap-1.5 px-2 py-1.5 text-[12.5px] text-accent hover:bg-paper-deep transition"
              >
                <Plus size={11} strokeWidth={2} /> Create workspace
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
