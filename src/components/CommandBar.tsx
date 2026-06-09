"use client";
import {
  Plus, Settings, Sun, Moon, Command as CommandIcon,
  LayoutDashboard, List, Grid3x3, GanttChart, Calendar, Activity, Flame,
  ArrowRight, Search, Sparkles, Inbox, User, BarChart3, Wrench,
} from "lucide-react";
import { useStore, type View } from "@/lib/store";
import { useEffect, useMemo, useRef, useState } from "react";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { UserMenu } from "./UserMenu";
import type { SessionUserDTO, WorkspaceDTO, TaskDTO, PersonDTO, ProjectDTO, TagDTO } from "@/lib/types";

type Props = {
  workspaces: { current: WorkspaceDTO; all: WorkspaceDTO[] };
  user: SessionUserDTO;
  canWrite: boolean;
  tasks: TaskDTO[];
  people: PersonDTO[];
  projects: ProjectDTO[];
  tags: TagDTO[];
  workloadAlert?: boolean;
};

const VIEWS: { key: View; label: string; short: string; hint: string; Icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }[] = [
  { key: "dashboard", label: "Home",     short: "home",     hint: "G H", Icon: LayoutDashboard },
  { key: "plan",      label: "Plan",     short: "plan",     hint: "G P", Icon: GanttChart },
  { key: "requests",  label: "Requests", short: "req",      hint: "G R", Icon: Inbox },
  { key: "capacity",  label: "Capacity", short: "cap",      hint: "G C", Icon: BarChart3 },
  { key: "me",        label: "Me",       short: "me",       hint: "G M", Icon: User },
  { key: "list",      label: "List",     short: "list",     hint: "G L", Icon: List },
  { key: "activity",  label: "Activity", short: "log",      hint: "G A", Icon: Activity },
  { key: "admin",     label: "Admin",    short: "adm",      hint: "G S", Icon: Wrench },
];

type Item = {
  id: string;
  group: "Jump to" | "Actions" | "Create" | "Tasks" | "People" | "Projects" | "Tags";
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  run: () => void;
};

function fuzzy(query: string, target: string): number {
  if (!query) return 0.5;
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  const i = t.indexOf(q);
  if (i === -1) {
    let s = 0, qi = 0;
    for (let ti = 0; ti < t.length && qi < q.length; ti++) {
      if (t[ti] === q[qi]) { qi++; s++; }
    }
    return qi === q.length ? s / (t.length + 10) : 0;
  }
  return 1 - i / (t.length + 10);
}

export function CommandBar({
  workspaces, user, canWrite, tasks, people, projects, tags, workloadAlert,
}: Props) {
  const active = useStore((s) => s.activeView);
  const setActiveView = useStore((s) => s.setActiveView);
  const setNew = useStore((s) => s.setNewTaskOpen);
  const setMgr = useStore((s) => s.setManagerOpen);
  const setSearchQuery = useStore((s) => s.setSearchQuery);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const openTask = useStore((s) => s.openTask);

  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Sync theme on mount
  useEffect(() => {
    try {
      const t = (document.documentElement.dataset.theme || "light") as "light" | "dark";
      if (t !== theme) setTheme(t);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push search query with debounce (so views filter by typed text)
  useEffect(() => {
    const id = setTimeout(() => setSearchQuery(q), 200);
    return () => clearTimeout(id);
  }, [q, setSearchQuery]);

  // Cmd+K / "/" focus the input; Esc blurs.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setFocused(true);
      } else if (e.key === "Escape" && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
        setFocused(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Click outside → blur results
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setFocused(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const createSyntax = useMemo(() => {
    const m = q.match(/^\+\s*task\s+(.+)$/i) || q.match(/^\+\s*(.+)$/);
    return m ? m[1].trim() : null;
  }, [q]);

  const items: Item[] = useMemo(() => {
    const out: Item[] = [];
    for (const v of VIEWS) {
      out.push({
        id: `nav:${v.key}`,
        group: "Jump to",
        label: v.label,
        hint: v.hint,
        icon: <v.Icon size={13} strokeWidth={1.8} />,
        run: () => { setActiveView(v.key); inputRef.current?.blur(); setQ(""); setFocused(false); },
      });
    }
    if (canWrite) {
      out.push({
        id: "act:new",
        group: "Actions",
        label: createSyntax ? `Create task "${createSyntax}"` : "New task",
        hint: "N",
        icon: <Plus size={13} strokeWidth={2} />,
        run: () => { setNew(true); inputRef.current?.blur(); setQ(""); setFocused(false); },
      });
      out.push({
        id: "act:settings",
        group: "Actions",
        label: "Open settings",
        hint: "G S",
        icon: <Settings size={13} strokeWidth={1.8} />,
        run: () => { setActiveView("admin"); inputRef.current?.blur(); setQ(""); setFocused(false); },
      });
    }
    out.push({
      id: "act:theme",
      group: "Actions",
      label: theme === "dark" ? "Switch to light" : "Switch to dark",
      icon: theme === "dark" ? <Sun size={13} /> : <Moon size={13} />,
      run: () => { toggleTheme(); inputRef.current?.blur(); setQ(""); setFocused(false); },
    });

    for (const t of tasks) {
      out.push({
        id: `task:${t.id}`,
        group: "Tasks",
        label: t.title,
        hint: t.status,
        run: () => { openTask(t.id); inputRef.current?.blur(); setQ(""); setFocused(false); },
      });
    }
    for (const p of people) {
      out.push({
        id: `person:${p.id}`,
        group: "People",
        label: p.name,
        run: () => { setActiveView("workload"); inputRef.current?.blur(); setQ(""); setFocused(false); },
      });
    }
    for (const p of projects) {
      out.push({
        id: `proj:${p.id}`,
        group: "Projects",
        label: p.name,
        run: () => { setActiveView("list"); inputRef.current?.blur(); setQ(""); setFocused(false); },
      });
    }
    for (const t of tags) {
      out.push({
        id: `tag:${t.id}`,
        group: "Tags",
        label: `#${t.name}`,
        run: () => { setActiveView("list"); inputRef.current?.blur(); setQ(""); setFocused(false); },
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, people, projects, tags, canWrite, theme, createSyntax]);

  const filtered = useMemo(() => {
    if (!q) return items.slice(0, 24);
    if (createSyntax) {
      const create = items.find((i) => i.id === "act:new");
      const rest = items
        .filter((i) => i.id !== "act:new")
        .map((it) => ({ it, s: fuzzy(createSyntax, it.label) }))
        .filter(({ s }) => s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 20)
        .map(({ it }) => it);
      return create ? [create, ...rest] : rest;
    }
    return items
      .map((it) => ({ it, s: fuzzy(q, it.label) }))
      .filter(({ s }) => s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map(({ it }) => it);
  }, [q, items, createSyntax]);

  useEffect(() => {
    if (idx >= filtered.length) setIdx(0);
  }, [filtered, idx]);

  return (
    <header className="relative h-[54px] shrink-0 flex items-center px-4 border-b hairline glass z-40">
      {/* Left — ASCII logo + workspace */}
      <div className="flex items-center gap-2 min-w-[240px]">
        <div className="studio-mark h-6 w-[28px] grid place-items-center text-[10.5px]">
          ▚▞
        </div>
        <span className="text-[12.5px] font-semibold text-ink tracking-[0.02em] lowercase">
          planner<span className="text-accent">://</span>
        </span>
        <WorkspaceSwitcher current={workspaces.current} all={workspaces.all} />
      </div>

      {/* Center — unified command input */}
      <div className="flex-1 flex items-center justify-center">
        <div ref={wrapRef} className="relative w-full max-w-[640px]">
          <div
            className={[
              "relative h-[34px] flex items-center bg-paper-deep border transition",
              focused ? "border-accent" : "hairline hover:border-[var(--color-muted-soft)]",
            ].join(" ")}
          >
            <span className={`pl-2.5 pr-1.5 text-[12px] font-semibold ${focused ? "text-accent" : "text-muted"}`}>
              {focused ? ">" : "$"}
            </span>
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => { setQ(e.target.value); setIdx(0); }}
              onFocus={() => setFocused(true)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(filtered.length - 1, i + 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
                else if (e.key === "Enter") { e.preventDefault(); filtered[idx]?.run(); }
              }}
              placeholder='jump / create / search   —   try "+task Onboarding flow"'
              className="flex-1 !bg-transparent !border-0 text-[12.5px] text-ink placeholder:text-muted focus:outline-none px-0"
              style={{ boxShadow: "none" }}
            />
            <kbd className="mr-2 inline-flex items-center gap-1 h-[18px] px-1 mono text-[10px] text-muted">
              <CommandIcon size={9} strokeWidth={2} />K
            </kbd>
            <Search size={0} className="hidden" /><ArrowRight size={0} className="hidden" />
          </div>

          {focused && (
            <div
              className="absolute left-0 right-0 top-[38px] border hairline bg-paper elev-3 overflow-hidden slide-up z-50"
              onMouseDown={(e) => e.preventDefault()}
            >
              <div className="max-h-[56vh] overflow-auto py-1">
                {filtered.length === 0 && (
                  <div className="px-4 py-6 text-center text-[12px] text-muted">~ no matches ~</div>
                )}
                {filtered.map((it, i) => {
                  const prev = i > 0 ? filtered[i - 1] : null;
                  const showGroup = !prev || prev.group !== it.group;
                  return (
                    <div key={it.id}>
                      {showGroup && (
                        <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-[0.14em] font-semibold text-muted">
                          {"// " + it.group}
                        </div>
                      )}
                      <button
                        onMouseEnter={() => setIdx(i)}
                        onClick={() => it.run()}
                        className={[
                          "w-full flex items-center gap-2 px-3 py-1.5 text-[12.5px] text-left transition font-mono",
                          i === idx
                            ? "bg-ink text-paper"
                            : "text-ink hover:bg-paper-deep",
                        ].join(" ")}
                      >
                        <span className={`w-3 inline-flex items-center justify-center ${i === idx ? "text-accent" : "text-muted"}`}>
                          {i === idx ? "▸" : " "}
                        </span>
                        <span className="w-3.5 inline-flex items-center justify-center opacity-80">{it.icon}</span>
                        <span className="flex-1 truncate">{it.label}</span>
                        {it.hint && (
                          <span className={`mono text-[10px] px-1 ${i === idx ? "text-paper/70" : "text-muted"}`}>
                            {it.hint}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="statusline">
                <span className="seg-bg">normal</span>
                <span>↵ open</span>
                <span>↑↓ move</span>
                <span>esc close</span>
                <span className="ml-auto opacity-70">{filtered.length} match{filtered.length === 1 ? "" : "es"}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right — view switcher, theme, settings, user */}
      <div className="flex items-center gap-1.5 min-w-[240px] justify-end">
        <nav className="seg" aria-label="Views">
          {VIEWS.map((v) => {
            const isActive = active === v.key;
            const showDot = v.key === "workload" && workloadAlert;
            return (
              <button
                key={v.key}
                onClick={() => setActiveView(v.key)}
                data-active={isActive}
                className="seg-btn relative"
                title={`${v.label} · ${v.hint}`}
                aria-label={v.label}
              >
                <span>{v.short}</span>
                {showDot && (
                  <span
                    className="absolute top-[4px] right-[4px] h-1 w-1 rounded-full blink"
                    style={{ background: "var(--color-warn)" }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          onClick={toggleTheme}
          className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-ink hover:bg-paper-deep transition border hairline"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun size={12} strokeWidth={1.8} /> : <Moon size={12} strokeWidth={1.8} />}
        </button>
        {canWrite && (
          <button
            onClick={() => setActiveView("admin")}
            className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-ink hover:bg-paper-deep transition border hairline"
            aria-label="Settings"
            title="Settings"
          >
            <Settings size={12} strokeWidth={1.8} />
          </button>
        )}
        {canWrite && (
          <button
            onClick={() => setNew(true)}
            className="ml-0.5 h-7 inline-flex items-center gap-1.5 px-2 bg-accent text-paper text-[11.5px] font-semibold hover:bg-accent-deep transition"
            style={{ letterSpacing: "0.04em" }}
          >
            <Plus size={11} strokeWidth={2.4} />
            new
            <kbd className="mono text-[10px] opacity-80 !bg-transparent !border-0 !text-paper/80 !p-0">[n]</kbd>
          </button>
        )}
        <UserMenu user={user} role={workspaces.current.role} />
      </div>
    </header>
  );
}
