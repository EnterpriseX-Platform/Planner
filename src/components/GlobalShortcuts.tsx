"use client";
import { useEffect, useRef } from "react";
import { useStore, type View } from "@/lib/store";

const GO_MAP: Record<string, View> = {
  h: "dashboard",
  d: "dashboard",
  p: "plan",
  r: "requests",
  c: "capacity",
  m: "me",
  s: "admin",
  l: "list",
  a: "activity",
  // legacy
  g: "grid",
  t: "timeline",
  w: "workload",
};

function isEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (el.isContentEditable) return true;
  return false;
}

export function GlobalShortcuts({ canWrite }: { canWrite: boolean }) {
  const setActiveView = useStore((s) => s.setActiveView);
  const setNewTaskOpen = useStore((s) => s.setNewTaskOpen);
  const setCommandOpen = useStore((s) => s.setCommandOpen);
  const setHelpOpen = useStore((s) => s.setHelpOpen);
  const commandOpen = useStore((s) => s.commandOpen);
  const openTaskId = useStore((s) => s.openTaskId);
  const newTaskOpen = useStore((s) => s.newTaskOpen);
  const managerOpen = useStore((s) => s.managerOpen);
  const helpOpen = useStore((s) => s.helpOpen);
  const openTask = useStore((s) => s.openTask);
  const setManagerOpen = useStore((s) => s.setManagerOpen);

  const goPending = useRef<number | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const meta = e.metaKey || e.ctrlKey;
      // Cmd+K — focus the CommandBar input (handled there). No-op here.

      // Cmd+Z / Cmd+Shift+Z — undo/redo
      if (meta && (e.key === "z" || e.key === "Z")) {
        if (isEditable(e.target)) return;
        e.preventDefault();
        if (e.shiftKey) useStore.getState().redo();
        else useStore.getState().undo();
        return;
      }

      if (isEditable(e.target)) return;

      // Escape — close modals
      if (e.key === "Escape") {
        if (commandOpen) setCommandOpen(false);
        else if (helpOpen) setHelpOpen(false);
        else if (newTaskOpen) setNewTaskOpen(false);
        else if (openTaskId) openTask(null);
        else if (managerOpen) setManagerOpen(false);
        return;
      }

      // Shift+? — help
      if (e.key === "?" && e.shiftKey) {
        e.preventDefault();
        setHelpOpen(true);
        return;
      }

      // "/" — focus command input
      if (e.key === "/") {
        const input = document.querySelector<HTMLInputElement>(
          'input[placeholder^="Jump to"]',
        );
        if (input) {
          e.preventDefault();
          input.focus();
          input.select();
        }
        return;
      }

      // "N" — new task
      if ((e.key === "n" || e.key === "N") && !meta && canWrite) {
        e.preventDefault();
        setNewTaskOpen(true);
        return;
      }

      // "G" then X — go to view (Linear style)
      if (e.key === "g" || e.key === "G") {
        if (goPending.current) {
          window.clearTimeout(goPending.current);
          goPending.current = null;
        }
        goPending.current = window.setTimeout(() => {
          goPending.current = null;
        }, 1200);
        return;
      }

      if (goPending.current) {
        const v = GO_MAP[e.key.toLowerCase()];
        if (v) {
          e.preventDefault();
          window.clearTimeout(goPending.current);
          goPending.current = null;
          setActiveView(v);
        }
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    canWrite,
    commandOpen,
    helpOpen,
    newTaskOpen,
    openTaskId,
    managerOpen,
    setActiveView,
    setCommandOpen,
    setHelpOpen,
    setNewTaskOpen,
    openTask,
    setManagerOpen,
  ]);

  return null;
}
