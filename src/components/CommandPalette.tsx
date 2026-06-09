"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, type View } from "@/lib/store";
import {
  LayoutDashboard,
  List,
  Grid,
  Calendar,
  BarChart3,
  Activity,
  Plus,
  Settings,
  Moon,
  LogOut,
  Search,
} from "lucide-react";
import { signOutAction } from "@/app/actions";
import type { PersonDTO, ProjectDTO, TagDTO, TaskDTO } from "@/lib/types";

type Item = {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  run: () => void;
};

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  projects: ProjectDTO[];
  tags: TagDTO[];
  canWrite: boolean;
};

function fuzzy(query: string, target: string): number {
  if (!query) return 0.5;
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  const i = t.indexOf(q);
  if (i === -1) {
    // subsequence scoring
    let s = 0;
    let qi = 0;
    for (let ti = 0; ti < t.length && qi < q.length; ti++) {
      if (t[ti] === q[qi]) {
        qi++;
        s++;
      }
    }
    return qi === q.length ? s / (t.length + 10) : 0;
  }
  return 1 - i / (t.length + 10);
}

export function CommandPalette({ tasks, people, projects, tags, canWrite }: Props) {
  const open = useStore((s) => s.commandOpen);
  const setOpen = useStore((s) => s.setCommandOpen);
  const setActiveView = useStore((s) => s.setActiveView);
  const setNewTaskOpen = useStore((s) => s.setNewTaskOpen);
  const setManagerOpen = useStore((s) => s.setManagerOpen);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const openTask = useStore((s) => s.openTask);

  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items: Item[] = useMemo(() => {
    const out: Item[] = [];
    const nav: { v: View; label: string; icon: React.ReactNode }[] = [
      { v: "dashboard", label: "Go to Dashboard", icon: <LayoutDashboard size={13} /> },
      { v: "list", label: "Go to List", icon: <List size={13} /> },
      { v: "grid", label: "Go to Grid", icon: <Grid size={13} /> },
      { v: "timeline", label: "Go to Timeline", icon: <BarChart3 size={13} /> },
      { v: "calendar", label: "Go to Calendar", icon: <Calendar size={13} /> },
      { v: "workload", label: "Go to Workload", icon: <BarChart3 size={13} /> },
      { v: "activity", label: "Go to Activity", icon: <Activity size={13} /> },
    ];
    for (const n of nav) {
      out.push({
        id: `nav:${n.v}`,
        group: "Navigate",
        label: n.label,
        icon: n.icon,
        run: () => {
          setActiveView(n.v);
          setOpen(false);
        },
      });
    }

    if (canWrite) {
      out.push({
        id: "act:new-task",
        group: "Actions",
        label: "New task",
        icon: <Plus size={13} />,
        run: () => {
          setNewTaskOpen(true);
          setOpen(false);
        },
      });
      out.push({
        id: "act:settings",
        group: "Actions",
        label: "Open settings",
        icon: <Settings size={13} />,
        run: () => {
          setActiveView("admin");
          setOpen(false);
        },
      });
    }
    out.push({
      id: "act:toggle-theme",
      group: "Actions",
      label: "Toggle theme",
      icon: <Moon size={13} />,
      run: () => {
        toggleTheme();
        setOpen(false);
      },
    });
    out.push({
      id: "act:signout",
      group: "Actions",
      label: "Sign out",
      icon: <LogOut size={13} />,
      run: () => {
        signOutAction();
      },
    });

    for (const t of tasks) {
      out.push({
        id: `task:${t.id}`,
        group: "Tasks",
        label: t.title,
        hint: t.status,
        run: () => {
          openTask(t.id);
          setOpen(false);
        },
      });
    }
    for (const p of people) {
      out.push({
        id: `person:${p.id}`,
        group: "People",
        label: p.name,
        run: () => {
          setActiveView("workload");
          setOpen(false);
        },
      });
    }
    for (const p of projects) {
      out.push({
        id: `proj:${p.id}`,
        group: "Projects",
        label: p.name,
        run: () => {
          setActiveView("list");
          setOpen(false);
        },
      });
    }
    for (const t of tags) {
      out.push({
        id: `tag:${t.id}`,
        group: "Tags",
        label: `#${t.name}`,
        run: () => {
          setActiveView("list");
          setOpen(false);
        },
      });
    }
    return out;
  }, [tasks, people, projects, tags, canWrite, setActiveView, setOpen, setNewTaskOpen, setManagerOpen, toggleTheme, openTask]);

  const filtered = useMemo(() => {
    if (!q) return items.slice(0, 60);
    return items
      .map((it) => ({ it, s: fuzzy(q, it.label) }))
      .filter(({ s }) => s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 60)
      .map(({ it }) => it);
  }, [q, items]);

  useEffect(() => {
    if (idx >= filtered.length) setIdx(0);
  }, [filtered, idx]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-4 fade-in"
      style={{ background: "rgba(10,10,10,0.45)", backdropFilter: "blur(3px)" }}
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="mt-[12vh] w-full max-w-xl rounded-lg bg-paper border hairline overflow-hidden scale-in"
        style={{ boxShadow: "0 10px 40px -10px rgba(0,0,0,0.35)" }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 h-11 border-b hairline">
          <Search size={14} className="text-muted" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                filtered[idx]?.run();
              }
            }}
            placeholder="Search tasks, actions, pages…"
            className="flex-1 bg-transparent text-[13.5px] text-ink placeholder:text-muted focus:outline-none"
          />
          <kbd className="mono text-[10px] text-muted border hairline rounded bg-paper-deep px-1.5 py-0.5">
            Esc
          </kbd>
        </div>
        <div className="max-h-[50vh] overflow-auto py-1">
          {filtered.length === 0 && (
            <div className="px-4 py-6 text-center text-[13px] text-muted">No results.</div>
          )}
          {filtered.map((it, i) => {
            const prev = i > 0 ? filtered[i - 1] : null;
            const showGroup = !prev || prev.group !== it.group;
            return (
              <div key={it.id}>
                {showGroup && (
                  <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wider font-semibold text-muted">
                    {it.group}
                  </div>
                )}
                <button
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => it.run()}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-[13px] text-left ${
                    i === idx ? "bg-paper-deep text-ink" : "text-ink hover:bg-paper-deep/50"
                  }`}
                >
                  <span className="text-muted w-4 inline-flex items-center justify-center">
                    {it.icon}
                  </span>
                  <span className="flex-1 truncate">{it.label}</span>
                  {it.hint && (
                    <span className="text-[10.5px] mono text-muted">{it.hint}</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
