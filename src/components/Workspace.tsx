"use client";
import { useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useStore, type View } from "@/lib/store";
import { CommandBar } from "./CommandBar";
import { TimelineView } from "./TimelineView";
import { TaskDialog } from "./TaskDialog";
import { TaskPanel } from "./TaskPanel";
import { ManageDrawer } from "./ManageDrawer";
import { ListView } from "./views/ListView";
import { GridView } from "./views/GridView";
import { CalendarView } from "./views/CalendarView";
import { WorkloadView, computeWorkloadAlert } from "./views/WorkloadView";
import { DashboardView } from "./views/DashboardView";
import { ActivityView } from "./views/ActivityView";
import { PlanView } from "./views/PlanView";
import { RequestsView } from "./views/RequestsView";
import { CapacityView } from "./views/CapacityView";
import { MeView } from "./views/MeView";
import { AdminView } from "./views/AdminView";
import { EventListener } from "./EventListener";
import { CommandPalette } from "./CommandPalette";
import { ShortcutsHelp } from "./ShortcutsHelp";
import { GlobalShortcuts } from "./GlobalShortcuts";
import { ShortcutHintToast } from "./ShortcutHintToast";
import {
  PersonDTO,
  ProjectDTO,
  SessionUserDTO,
  TagDTO,
  TaskDTO,
  TeamDTO,
  WorkspaceDTO,
  TimeOffDTO,
  HolidayDTO,
  ActivityDTO,
  DependencyDTO,
} from "@/lib/types";
import type { RequestDTO } from "@/app/actions-org";
import { BulkBar } from "./BulkBar";
import { UndoToasts } from "./UndoToasts";

type Props = {
  tasks: TaskDTO[];
  people: PersonDTO[];
  tags: TagDTO[];
  projects: ProjectDTO[];
  workspaces: { current: WorkspaceDTO; all: WorkspaceDTO[] };
  user: SessionUserDTO;
  activity: ActivityDTO[];
  timeOffs: TimeOffDTO[];
  holidays: HolidayDTO[];
  dependencies: DependencyDTO[];
  initialView?: View;
  teams: TeamDTO[];
  requests: RequestDTO[];
  skills: { id: string; name: string; category: string | null }[];
  departments: { id: string; name: string; color: string | null; teams: { id: string; name: string; color: string | null }[] }[];
  peopleDetail: { id: string; name: string; color: string | null; teamId: string | null; teamName: string | null; departmentName: string | null; skills: { id: string; name: string; level: number }[] }[];
};

const RANK: Record<string, number> = {
  OWNER: 5,
  ADMIN: 4,
  MANAGER: 3,
  MEMBER: 2,
  VIEWER: 1,
};

export default function Workspace({
  tasks,
  people,
  tags,
  projects,
  workspaces,
  user,
  activity,
  timeOffs,
  holidays,
  dependencies,
  initialView,
  teams,
  requests,
  skills,
  departments,
  peopleDetail,
}: Props) {
  const activeView = useStore((s) => s.activeView);
  const setActiveView = useStore((s) => s.setActiveView);
  const router = useRouter();
  const pathname = usePathname();

  // Path <-> activeView sync.
  // On mount we hydrate activeView from initialView (from server page.tsx).
  // Pathname → activeView (reads URL).
  // activeView → pathname (writes URL) — but skip if already in sync.

  useEffect(() => {
    if (initialView && initialView !== activeView) setActiveView(initialView);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const VALID_URL_VIEWS: View[] = useMemo(
    () => ["plan", "requests", "capacity", "me", "admin", "list", "grid", "timeline", "calendar", "workload", "activity"],
    [],
  );

  function urlViewFromPath(pn: string): View {
    const segments = pn.split("/").filter(Boolean);
    const last = segments[segments.length - 1];
    return VALID_URL_VIEWS.includes(last as View) ? (last as View) : "dashboard";
  }

  // Keep pathname -> activeView in sync.
  // When activeView is changed in-app (gear click, palette), we push the URL to match.
  // But we DON'T overwrite a just-set activeView from pathname during the navigation roundtrip.
  const pendingActiveView = useRef<View | null>(null);

  useEffect(() => {
    const urlView = urlViewFromPath(pathname);
    // If pathname matches the view we intended, clear the pending flag and we're done.
    if (pendingActiveView.current && urlView === pendingActiveView.current) {
      pendingActiveView.current = null;
      return;
    }
    if (pendingActiveView.current) return; // still mid-navigation, don't override
    if (urlView !== activeView) setActiveView(urlView);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const skipFirstActiveViewRun = useRef(true);
  useEffect(() => {
    if (skipFirstActiveViewRun.current) {
      skipFirstActiveViewRun.current = false;
      return;
    }
    const urlView = urlViewFromPath(pathname);
    if (urlView === activeView) return;
    pendingActiveView.current = activeView;
    const target = activeView === "dashboard" ? "/" : `/${activeView}`;
    router.replace(target, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView]);

  const openTaskId = useStore((s) => s.openTaskId);
  const openTask = useStore((s) => s.openTask);
  const newTaskOpen = useStore((s) => s.newTaskOpen);
  const newTaskDefaults = useStore((s) => s.newTaskDefaults);
  const setNewTaskOpen = useStore((s) => s.setNewTaskOpen);
  const managerOpen = useStore((s) => s.managerOpen);
  const setManagerOpen = useStore((s) => s.setManagerOpen);

  // Any view switch closes lingering drawers / modals so nothing leaks between views.
  const prevViewRef = useRef(activeView);
  useEffect(() => {
    if (prevViewRef.current !== activeView) {
      prevViewRef.current = activeView;
      if (managerOpen) setManagerOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView]);
  const searchQuery = useStore((s) => s.searchQuery);
  const anchor = useStore((s) => s.anchor);

  const role = workspaces.current.role;
  const canWrite = RANK[role] >= RANK.MEMBER;
  const isManager = RANK[role] >= RANK.MANAGER;

  const q = searchQuery.trim().toLowerCase();
  const filteredTasks = useMemo(() => {
    if (!q) return tasks;
    return tasks.filter((t) => {
      if (t.title.toLowerCase().includes(q)) return true;
      if (t.assignments.some((a) => a.person.name.toLowerCase().includes(q))) return true;
      if (t.tags.some((tg) => tg.tag.name.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [tasks, q]);

  const filteredPeople = useMemo(() => {
    if (!q) return people;
    const peopleWithTask = new Set<string>();
    for (const t of filteredTasks) for (const a of t.assignments) peopleWithTask.add(a.personId);
    return people.filter((p) => peopleWithTask.has(p.id) || p.name.toLowerCase().includes(q));
  }, [people, filteredTasks, q]);

  const workloadAlert = useMemo(
    () => computeWorkloadAlert(tasks, people, anchor, timeOffs, holidays),
    [tasks, people, anchor, timeOffs, holidays],
  );

  const openedTask = openTaskId ? tasks.find((t) => t.id === openTaskId) ?? null : null;

  return (
    <div className="relative flex h-screen flex-col bg-paper">
      <CommandBar
        workspaces={workspaces}
        user={user}
        canWrite={canWrite}
        tasks={tasks}
        people={people}
        projects={projects}
        tags={tags}
        workloadAlert={workloadAlert}
      />
      <div className="flex-1 min-h-0 overflow-hidden relative">
        {activeView === "dashboard" && (
          <DashboardView tasks={tasks} people={people} projects={projects} activity={activity} />
        )}
        {activeView === "list" && (
          <ListView tasks={filteredTasks} people={filteredPeople} tags={tags} />
        )}
        {activeView === "grid" && (
          <GridView tasks={filteredTasks} people={filteredPeople} tags={tags} />
        )}
        {activeView === "timeline" && (
          <TimelineView tasks={filteredTasks} people={filteredPeople} tags={tags} dependencies={dependencies} />
        )}
        {activeView === "calendar" && (
          <CalendarView
            tasks={filteredTasks}
            people={filteredPeople}
            tags={tags}
            timeOffs={timeOffs}
            holidays={holidays}
          />
        )}
        {activeView === "workload" && (
          <WorkloadView
            tasks={filteredTasks}
            people={filteredPeople}
            tags={tags}
            timeOffs={timeOffs}
            holidays={holidays}
          />
        )}
        {activeView === "activity" && <ActivityView people={people} />}
        {activeView === "plan" && (
          <PlanView
            tasks={filteredTasks}
            people={filteredPeople}
            teams={teams}
            requests={requests.filter((r) => r.status === "PENDING")}
            timeOffs={timeOffs}
            holidays={holidays}
          />
        )}
        {activeView === "requests" && (
          <RequestsView
            requests={requests}
            projects={projects}
            people={people}
            skills={skills}
            canApprove={isManager}
          />
        )}
        {activeView === "capacity" && (
          <CapacityView
            tasks={tasks}
            people={people}
            teams={teams}
            timeOffs={timeOffs}
            holidays={holidays}
            skills={skills}
          />
        )}
        {activeView === "admin" && (
          <AdminView
            people={people}
            peopleDetail={peopleDetail}
            teams={teams}
            departments={departments}
            skills={skills}
            projects={projects}
            tags={tags}
            canManage={isManager}
          />
        )}
        {activeView === "me" && (
          <MeView
            tasks={tasks}
            people={people}
            teams={teams}
            timeOffs={timeOffs}
            currentUserId={user.id}
            workspaceId={workspaces.current.id}
          />
        )}
      </div>

      {/* Creation modal (centered) */}
      {canWrite && (
        <TaskDialog
          open={newTaskOpen}
          onClose={() => setNewTaskOpen(false)}
          people={people}
          tags={tags}
          tasks={tasks}
          dependencies={dependencies}
          defaults={newTaskDefaults ?? undefined}
        />
      )}

      {/* Edit / view → floating right panel */}
      {canWrite && openedTask && (
        <TaskPanel
          task={openedTask}
          people={people}
          tags={tags}
          tasks={tasks}
          dependencies={dependencies}
          currentUserId={user.id}
          currentRole={role}
          onClose={() => openTask(null)}
        />
      )}

      {canWrite && (
        <ManageDrawer
          open={managerOpen}
          onClose={() => setManagerOpen(false)}
          people={people}
          tags={tags}
          projects={projects}
          timeOffs={timeOffs}
          holidays={holidays}
          canShare={isManager}
        />
      )}

      <CommandPalette tasks={tasks} people={people} projects={projects} tags={tags} canWrite={canWrite} />
      <ShortcutsHelp />
      <GlobalShortcuts canWrite={canWrite} />
      <ShortcutHintToast />
      {canWrite && <BulkBar tasks={tasks} tags={tags} />}
      <UndoToasts />
      <EventListener basePath={process.env.NEXT_PUBLIC_BASE_PATH || "/planner"} />
    </div>
  );
}
