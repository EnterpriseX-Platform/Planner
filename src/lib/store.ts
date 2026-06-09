"use client";
import { create } from "zustand";

export type View =
  | "dashboard"
  | "plan"
  | "requests"
  | "capacity"
  | "me"
  | "admin"
  | "list"
  | "grid"
  | "timeline"
  | "calendar"
  | "workload"
  | "activity";
export type ThemeMode = "light" | "dark";

export type NewTaskDefaults = {
  startAt?: string;
  endAt?: string;
  personId?: string;
  tagId?: string;
};

type State = {
  activeView: View;
  anchor: string; // ISO date
  openTaskId: string | null;
  newTaskOpen: boolean;
  managerOpen: boolean;
  searchQuery: string;
  newTaskDefaults: NewTaskDefaults | null;
  theme: ThemeMode;
  commandOpen: boolean;
  helpOpen: boolean;
  selectedTaskIds: Set<string>;
  lastSelectedTaskId: string | null;
  undoStack: { label: string; undo: () => Promise<void> | void }[];
  redoStack: { label: string; redo: () => Promise<void> | void }[];
  toasts: { id: string; label: string; undo?: () => void | Promise<void> }[];
  setActiveView: (v: View) => void;
  setAnchor: (iso: string) => void;
  openTask: (id: string | null) => void;
  setNewTaskOpen: (b: boolean, defaults?: NewTaskDefaults | null) => void;
  setManagerOpen: (b: boolean) => void;
  setSearchQuery: (q: string) => void;
  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  setCommandOpen: (b: boolean) => void;
  setHelpOpen: (b: boolean) => void;
  toggleSelectedTask: (id: string) => void;
  selectTaskRange: (ids: string[], id: string) => void;
  setSelectedTaskIds: (ids: Set<string>) => void;
  clearSelectedTasks: () => void;
  pushUndo: (entry: { label: string; undo: () => Promise<void> | void; redo?: () => Promise<void> | void }) => void;
  undo: () => void;
  redo: () => void;
  pushToast: (t: { label: string; undo?: () => void | Promise<void> }) => void;
  dismissToast: (id: string) => void;
};

const DEFAULT_ANCHOR = (() => {
  const d = new Date("2026-04-20T00:00:00Z");
  return d.toISOString();
})();

export const useStore = create<State>((set, get) => ({
  activeView: "dashboard",
  anchor: DEFAULT_ANCHOR,
  openTaskId: null,
  newTaskOpen: false,
  managerOpen: false,
  searchQuery: "",
  newTaskDefaults: null,
  theme: "light",
  commandOpen: false,
  helpOpen: false,
  selectedTaskIds: new Set<string>(),
  lastSelectedTaskId: null,
  undoStack: [],
  redoStack: [],
  toasts: [],
  setActiveView: (v) => set({ activeView: v }),
  setAnchor: (iso) => set({ anchor: iso }),
  openTask: (id) => set({ openTaskId: id }),
  setNewTaskOpen: (b, defaults = null) =>
    set({ newTaskOpen: b, newTaskDefaults: b ? defaults : null }),
  setManagerOpen: (b) => set({ managerOpen: b }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setTheme: (t) => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = t;
      try { localStorage.setItem("planner-theme", t); } catch {}
    }
    set({ theme: t });
  },
  toggleTheme: () =>
    set((s) => {
      const next: ThemeMode = s.theme === "light" ? "dark" : "light";
      if (typeof document !== "undefined") {
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem("planner-theme", next); } catch {}
      }
      return { theme: next };
    }),
  setCommandOpen: (b) => set({ commandOpen: b }),
  setHelpOpen: (b) => set({ helpOpen: b }),
  toggleSelectedTask: (id) =>
    set((s) => {
      const next = new Set(s.selectedTaskIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { selectedTaskIds: next, lastSelectedTaskId: id };
    }),
  selectTaskRange: (ordered, id) =>
    set((s) => {
      const next = new Set(s.selectedTaskIds);
      const anchor = s.lastSelectedTaskId;
      if (!anchor || !ordered.includes(anchor)) {
        next.add(id);
        return { selectedTaskIds: next, lastSelectedTaskId: id };
      }
      const a = ordered.indexOf(anchor);
      const b = ordered.indexOf(id);
      if (a < 0 || b < 0) {
        next.add(id);
        return { selectedTaskIds: next, lastSelectedTaskId: id };
      }
      const [lo, hi] = a < b ? [a, b] : [b, a];
      for (let i = lo; i <= hi; i++) next.add(ordered[i]);
      return { selectedTaskIds: next, lastSelectedTaskId: id };
    }),
  setSelectedTaskIds: (ids) => set({ selectedTaskIds: ids }),
  clearSelectedTasks: () => set({ selectedTaskIds: new Set(), lastSelectedTaskId: null }),
  pushUndo: (entry) =>
    set((s) => ({
      undoStack: [...s.undoStack.slice(-19), entry],
      redoStack: [],
    })),
  undo: () => {
    const s = get();
    const last = s.undoStack[s.undoStack.length - 1];
    if (!last) return;
    set({ undoStack: s.undoStack.slice(0, -1) });
    Promise.resolve(last.undo()).catch(() => {});
  },
  redo: () => {
    const s = get();
    const last = s.redoStack[s.redoStack.length - 1];
    if (!last) return;
    set({ redoStack: s.redoStack.slice(0, -1) });
    Promise.resolve(last.redo()).catch(() => {});
  },
  pushToast: (t) =>
    set((s) => ({
      toasts: [...s.toasts, { id: Math.random().toString(36).slice(2, 9), ...t }],
    })),
  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
