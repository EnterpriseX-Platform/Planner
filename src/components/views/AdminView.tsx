"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Users, Building2, Layers, Briefcase, Award, Tag, Calendar, Share2, Import, Trash2, Plus, X, Edit2 } from "lucide-react";
import type { PersonDTO, ProjectDTO, TagDTO, TeamDTO } from "@/lib/types";
import { Avatar } from "../ui/Avatar";
import {
  setPersonTeam, setPersonSkills, createTeam, deleteTeam, updateTeam,
  createDepartment, deleteDepartment, updateDepartment,
  upsertSkill, deleteSkill, setProjectOwner,
} from "@/app/actions-org";
import { useStore } from "@/lib/store";

type Section =
  | "overview"
  | "people"
  | "teams"
  | "departments"
  | "skills"
  | "projects"
  | "tags"
  | "timeoff"
  | "holidays"
  | "share"
  | "import";

const SECTIONS: { key: Section; label: string; Icon: React.ComponentType<{ size?: number }>; description: string }[] = [
  { key: "overview",    label: "overview",    Icon: Award,     description: "workspace summary" },
  { key: "people",      label: "people",      Icon: Users,     description: "members, skills, team assignment" },
  { key: "teams",       label: "teams",       Icon: Building2, description: "teams grouped by department" },
  { key: "departments", label: "departments", Icon: Layers,    description: "org units" },
  { key: "skills",      label: "skills",      Icon: Award,     description: "skill catalog" },
  { key: "projects",    label: "projects",    Icon: Briefcase, description: "projects + owners" },
  { key: "tags",        label: "tags",        Icon: Tag,       description: "labels (open in drawer)" },
  { key: "timeoff",     label: "time-off",    Icon: Calendar,  description: "leaves & holidays (open in drawer)" },
  { key: "share",       label: "share",       Icon: Share2,    description: "public share links (open in drawer)" },
  { key: "import",      label: "import",      Icon: Import,    description: "CSV / JSON import (open in drawer)" },
];

type PersonDetail = {
  id: string;
  name: string;
  color: string | null;
  teamId: string | null;
  teamName: string | null;
  departmentName: string | null;
  skills: { id: string; name: string; level: number }[];
};

type DepartmentDetail = {
  id: string;
  name: string;
  color: string | null;
  teams: { id: string; name: string; color: string | null }[];
};

type Props = {
  people: PersonDTO[];
  peopleDetail: PersonDetail[];
  teams: TeamDTO[];
  departments: DepartmentDetail[];
  skills: { id: string; name: string; category: string | null }[];
  projects: ProjectDTO[];
  tags: TagDTO[];
  canManage: boolean;
};

export function AdminView({ people, peopleDetail, teams, departments, skills, projects, canManage }: Props) {
  const [section, setSection] = useState<Section>("overview");
  const setManagerOpen = useStore((s) => s.setManagerOpen);
  const pushToast = useStore((s) => s.pushToast);

  // Defensive: close any lingering manager drawer when entering Admin.
  useEffect(() => {
    setManagerOpen(false);
  }, [setManagerOpen]);

  const currentSection = SECTIONS.find((s) => s.key === section)!;

  return (
    <div className="h-full flex">
      {/* LEFT sidebar */}
      <aside className="w-[220px] shrink-0 border-r hairline bg-paper-deep/40 flex flex-col">
        <div className="px-3 py-2.5 border-b hairline">
          <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted">// admin</div>
          <div className="text-[13px] font-bold text-ink mt-0.5">settings</div>
        </div>
        <nav className="flex-1 overflow-y-auto py-1">
          {SECTIONS.map((s) => {
            const isActive = s.key === section;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setSection(s.key)}
                className={`w-full text-left px-3 py-2 text-[12px] flex items-center gap-2 transition capitalize ${
                  isActive
                    ? "bg-ink text-paper"
                    : "text-ink-soft hover:bg-paper-deep hover:text-ink"
                }`}
              >
                <s.Icon size={13} />
                <span>{s.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="px-3 py-2 border-t hairline text-[10.5px] text-muted">
          <div>{people.length} people · {teams.length} teams</div>
          <div>{projects.length} projects · {skills.length} skills</div>
        </div>
      </aside>

      {/* RIGHT content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="px-5 py-3 border-b hairline flex items-end justify-between">
          <div>
            <div className="text-[10.5px] uppercase tracking-[0.18em] text-muted">// {section}</div>
            <h1 className="text-[20px] font-bold text-ink leading-tight capitalize">{currentSection.label}</h1>
            <div className="text-[11.5px] text-muted mt-0.5">{currentSection.description}</div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          {section === "overview" && <OverviewPanel people={people} teams={teams} departments={departments} skills={skills} projects={projects} />}
          {section === "people" && <PeoplePanel peopleDetail={peopleDetail} teams={teams} skills={skills} canManage={canManage} />}
          {section === "teams" && <TeamsPanel teams={teams} departments={departments} canManage={canManage} />}
          {section === "departments" && <DepartmentsPanel departments={departments} canManage={canManage} />}
          {section === "skills" && <SkillsPanel skills={skills} canManage={canManage} />}
          {section === "projects" && <ProjectsPanel projects={projects} people={people} canManage={canManage} />}
          {["tags", "timeoff", "share", "import"].includes(section) && (
            <DeferredPanel
              label={currentSection.label}
              onOpen={() => setManagerOpen(true)}
            />
          )}
        </div>

        <div className="statusline">
          <span className="seg-bg">admin</span>
          <span>{section}</span>
          <span className="ml-auto opacity-70">
            {canManage ? "edit allowed (manager role)" : "read-only"}
          </span>
        </div>
      </div>
    </div>
  );
}

// ========================================================================
// DEFERRED PANEL (legacy drawer bridge)
// ========================================================================
function DeferredPanel({ label, onOpen }: { label: string; onOpen: () => void }) {
  return (
    <div className="p-8">
      <div className="border hairline bg-paper-deep p-6 max-w-[520px]">
        <div className="text-[10.5px] uppercase tracking-[0.18em] text-muted mb-2">
          // {label}
        </div>
        <div className="text-[13px] text-ink mb-4">
          This section is still managed through the legacy drawer. Click below to open it.
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="h-8 px-4 bg-accent text-paper text-[12px] font-semibold hover:bg-accent-deep transition inline-flex items-center gap-1.5"
        >
          Open drawer
        </button>
      </div>
    </div>
  );
}

// ========================================================================
// OVERVIEW
// ========================================================================
function OverviewPanel({
  people, teams, departments, skills, projects,
}: {
  people: PersonDTO[];
  teams: TeamDTO[];
  departments: DepartmentDetail[];
  skills: { id: string; name: string; category: string | null }[];
  projects: ProjectDTO[];
}) {
  return (
    <div className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard label="people"      value={people.length}      />
      <StatCard label="departments" value={departments.length} />
      <StatCard label="teams"       value={teams.length}       />
      <StatCard label="projects"    value={projects.length}    />
      <StatCard label="skills"      value={skills.length}      />
      <StatCard label="unassigned"  value={people.filter((p) => !p.teamId).length} tone={people.filter((p) => !p.teamId).length > 0 ? "warn" : "ok"} />
    </div>
  );
}

function StatCard({ label, value, tone = "ink" }: { label: string; value: number; tone?: "ink" | "warn" | "ok" }) {
  const color =
    tone === "warn" ? "text-[var(--color-warn)]" :
    tone === "ok" ? "text-[var(--color-ok)]" :
    "text-ink";
  return (
    <div className="border hairline bg-paper-deep p-4">
      <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted">{label}</div>
      <div className={`text-[40px] font-bold leading-none mt-1 ${color}`}>{String(value).padStart(2, "0")}</div>
    </div>
  );
}

// ========================================================================
// PEOPLE
// ========================================================================
function PeoplePanel({
  peopleDetail, teams, skills, canManage,
}: {
  peopleDetail: PersonDetail[];
  teams: TeamDTO[];
  skills: { id: string; name: string; category: string | null }[];
  canManage: boolean;
}) {
  const [q, setQ] = useState("");
  const [isPending, startTransition] = useTransition();
  const pushToast = useStore((s) => s.pushToast);
  const filtered = useMemo(() => {
    const needle = q.toLowerCase();
    return peopleDetail.filter((p) => !needle || p.name.toLowerCase().includes(needle));
  }, [peopleDetail, q]);

  function updateTeam(personId: string, teamId: string | null) {
    startTransition(async () => {
      try { await setPersonTeam(personId, teamId); pushToast({ label: "team updated" }); }
      catch (e) { pushToast({ label: (e as Error).message }); }
    });
  }

  function toggleSkill(person: PersonDetail, skillId: string) {
    const has = person.skills.some((s) => s.id === skillId);
    const next = has
      ? person.skills.filter((s) => s.id !== skillId).map((s) => s.id)
      : [...person.skills.map((s) => s.id), skillId];
    startTransition(async () => {
      try { await setPersonSkills(person.id, next); pushToast({ label: "skills updated" }); }
      catch (e) { pushToast({ label: (e as Error).message }); }
    });
  }

  return (
    <div>
      <div className="px-5 py-2 border-b hairline flex items-center gap-2">
        <input
          type="text"
          placeholder="filter people…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-7 px-2 text-[12px] w-[240px]"
        />
        <span className="text-[11px] text-muted">{filtered.length} / {peopleDetail.length}</span>
      </div>
      <div className="divide-y divide-[var(--color-rule-soft)]">
        {filtered.map((p) => (
          <div key={p.id} className="px-5 py-3 grid grid-cols-[auto_minmax(180px,1fr)_minmax(180px,auto)_1fr] gap-4 items-start hover:bg-paper-deep/30">
            <div className="flex items-center gap-2">
              <Avatar name={p.name} color={p.color} size={28} />
              <span className="text-[13px] font-semibold text-ink">{p.name}</span>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted mb-1">team</div>
              {canManage ? (
                <select
                  value={p.teamId ?? ""}
                  onChange={(e) => updateTeam(p.id, e.target.value || null)}
                  className="h-7 px-2 text-[12px] w-full"
                  disabled={isPending}
                >
                  <option value="">— unassigned —</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name} · {t.departmentName}</option>
                  ))}
                </select>
              ) : (
                <span className="text-[12px] text-ink">{p.teamName ?? "—"}</span>
              )}
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted mb-1">dept</div>
              <span className="text-[12px] text-ink-soft">{p.departmentName ?? "—"}</span>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted mb-1">skills ({p.skills.length})</div>
              <div className="flex flex-wrap gap-1">
                {skills.map((s) => {
                  const on = p.skills.some((ps) => ps.id === s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!canManage || isPending}
                      onClick={() => toggleSkill(p, s.id)}
                      className={`h-6 px-2 text-[10.5px] border hairline transition ${
                        on ? "bg-accent text-paper border-accent" : "text-muted hover:text-ink hover:bg-paper-deep"
                      } ${!canManage ? "opacity-60 cursor-not-allowed" : ""}`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="p-10 text-center text-muted text-[12px]">~ no people matched ~</div>
        )}
      </div>
    </div>
  );
}

// ========================================================================
// TEAMS
// ========================================================================
function TeamsPanel({
  teams, departments, canManage,
}: {
  teams: TeamDTO[];
  departments: DepartmentDetail[];
  canManage: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newDeptId, setNewDeptId] = useState(departments[0]?.id ?? "");
  const pushToast = useStore((s) => s.pushToast);

  function handleCreate() {
    if (!newName.trim() || !newDeptId) return;
    startTransition(async () => {
      try {
        await createTeam(newName.trim(), newDeptId);
        setNewName("");
        pushToast({ label: "team created" });
      } catch (e) {
        pushToast({ label: (e as Error).message });
      }
    });
  }

  return (
    <div>
      {canManage && (
        <div className="px-5 py-3 border-b hairline flex items-center gap-2">
          <input
            placeholder="new team name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-7 px-2 text-[12px] w-[240px]"
          />
          <select
            value={newDeptId}
            onChange={(e) => setNewDeptId(e.target.value)}
            className="h-7 px-2 text-[12px]"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCreate}
            disabled={!newName.trim() || !newDeptId || isPending}
            className="h-7 px-3 bg-accent text-paper text-[11.5px] font-semibold hover:bg-accent-deep disabled:opacity-40 inline-flex items-center gap-1"
          >
            <Plus size={11} /> add
          </button>
        </div>
      )}
      <div className="divide-y divide-[var(--color-rule-soft)]">
        {teams.map((t) => (
          <div key={t.id} className="px-5 py-3 flex items-center gap-3">
            <span
              className="h-3 w-3 shrink-0"
              style={{ background: t.color ?? "var(--color-muted)" }}
            />
            <span className="text-[12.5px] font-semibold text-ink flex-1">{t.name}</span>
            <span className="text-[11px] text-muted">{t.departmentName}</span>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  if (!confirm(`Delete team "${t.name}"?`)) return;
                  startTransition(async () => {
                    try { await deleteTeam(t.id); pushToast({ label: "deleted" }); }
                    catch (e) { pushToast({ label: (e as Error).message }); }
                  });
                }}
                className="h-6 w-6 inline-flex items-center justify-center text-muted hover:text-[var(--color-danger)]"
              >
                <Trash2 size={11} />
              </button>
            )}
          </div>
        ))}
        {teams.length === 0 && <div className="p-10 text-center text-muted text-[12px]">~ no teams ~</div>}
      </div>
    </div>
  );
}

// ========================================================================
// DEPARTMENTS
// ========================================================================
function DepartmentsPanel({
  departments, canManage,
}: {
  departments: DepartmentDetail[];
  canManage: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [newName, setNewName] = useState("");
  const pushToast = useStore((s) => s.pushToast);

  return (
    <div>
      {canManage && (
        <div className="px-5 py-3 border-b hairline flex items-center gap-2">
          <input
            placeholder="new department name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-7 px-2 text-[12px] w-[280px]"
          />
          <button
            type="button"
            onClick={() => {
              if (!newName.trim()) return;
              startTransition(async () => {
                try {
                  await createDepartment(newName.trim());
                  setNewName("");
                  pushToast({ label: "dept created" });
                } catch (e) { pushToast({ label: (e as Error).message }); }
              });
            }}
            disabled={!newName.trim() || isPending}
            className="h-7 px-3 bg-accent text-paper text-[11.5px] font-semibold hover:bg-accent-deep disabled:opacity-40 inline-flex items-center gap-1"
          >
            <Plus size={11} /> add
          </button>
        </div>
      )}
      <div className="divide-y divide-[var(--color-rule-soft)]">
        {departments.map((d) => (
          <div key={d.id} className="px-5 py-3">
            <div className="flex items-center gap-3">
              <span
                className="h-3 w-3 shrink-0"
                style={{ background: d.color ?? "var(--color-muted)" }}
              />
              <span className="text-[12.5px] font-semibold text-ink uppercase tracking-wider flex-1">{d.name}</span>
              <span className="text-[11px] text-muted">{d.teams.length} teams</span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    if (!confirm(`Delete department "${d.name}"? (will cascade delete teams)`)) return;
                    startTransition(async () => {
                      try { await deleteDepartment(d.id); pushToast({ label: "deleted" }); }
                      catch (e) { pushToast({ label: (e as Error).message }); }
                    });
                  }}
                  className="h-6 w-6 inline-flex items-center justify-center text-muted hover:text-[var(--color-danger)]"
                >
                  <Trash2 size={11} />
                </button>
              )}
            </div>
            {d.teams.length > 0 && (
              <div className="mt-1.5 ml-6 text-[11px] text-muted flex flex-wrap gap-1.5">
                {d.teams.map((t) => (
                  <span key={t.id} className="px-1.5 py-0.5 border hairline">
                    {t.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {departments.length === 0 && <div className="p-10 text-center text-muted text-[12px]">~ no departments ~</div>}
      </div>
    </div>
  );
}

// ========================================================================
// SKILLS
// ========================================================================
function SkillsPanel({
  skills, canManage,
}: {
  skills: { id: string; name: string; category: string | null }[];
  canManage: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [newName, setNewName] = useState("");
  const [newCat, setNewCat] = useState("");
  const pushToast = useStore((s) => s.pushToast);
  const grouped = useMemo(() => {
    const out = new Map<string, typeof skills>();
    for (const s of skills) {
      const k = s.category ?? "uncategorized";
      if (!out.has(k)) out.set(k, []);
      out.get(k)!.push(s);
    }
    return out;
  }, [skills]);

  return (
    <div>
      {canManage && (
        <div className="px-5 py-3 border-b hairline flex items-center gap-2">
          <input
            placeholder="skill name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-7 px-2 text-[12px] w-[200px]"
          />
          <input
            placeholder="category (optional)"
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            className="h-7 px-2 text-[12px] w-[160px]"
          />
          <button
            type="button"
            onClick={() => {
              if (!newName.trim()) return;
              startTransition(async () => {
                try {
                  await upsertSkill(newName.trim(), newCat.trim() || undefined);
                  setNewName("");
                  setNewCat("");
                  pushToast({ label: "skill added" });
                } catch (e) { pushToast({ label: (e as Error).message }); }
              });
            }}
            disabled={!newName.trim() || isPending}
            className="h-7 px-3 bg-accent text-paper text-[11.5px] font-semibold hover:bg-accent-deep disabled:opacity-40 inline-flex items-center gap-1"
          >
            <Plus size={11} /> add
          </button>
        </div>
      )}
      <div className="p-5 space-y-5">
        {[...grouped.entries()].map(([cat, list]) => (
          <div key={cat}>
            <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1.5">
              // {cat}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {list.map((s) => (
                <div key={s.id} className="inline-flex items-center gap-1 border hairline bg-paper-deep text-[11.5px]">
                  <span className="px-2 py-1">{s.name}</span>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!confirm(`Delete skill "${s.name}"?`)) return;
                        startTransition(async () => {
                          try { await deleteSkill(s.id); pushToast({ label: "deleted" }); }
                          catch (e) { pushToast({ label: (e as Error).message }); }
                        });
                      }}
                      className="h-[26px] px-1.5 text-muted hover:text-[var(--color-danger)] border-l hairline"
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {skills.length === 0 && <div className="text-center text-muted text-[12px] py-10">~ no skills ~</div>}
      </div>
    </div>
  );
}

// ========================================================================
// PROJECTS
// ========================================================================
function ProjectsPanel({
  projects, people, canManage,
}: {
  projects: ProjectDTO[];
  people: PersonDTO[];
  canManage: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const pushToast = useStore((s) => s.pushToast);

  function updateOwner(projectId: string, ownerId: string | null) {
    startTransition(async () => {
      try { await setProjectOwner(projectId, ownerId); pushToast({ label: "owner updated" }); }
      catch (e) { pushToast({ label: (e as Error).message }); }
    });
  }

  return (
    <div className="divide-y divide-[var(--color-rule-soft)]">
      {projects.map((p) => (
        <div key={p.id} className="px-5 py-3 flex items-center gap-3 hover:bg-paper-deep/30">
          <span
            className="h-2 w-2 shrink-0"
            style={{ background: p.color ?? "var(--color-muted)" }}
          />
          <span className="text-[12.5px] font-semibold text-ink flex-1">{p.name}</span>
          <div className="text-[10px] uppercase tracking-wider text-muted">owner</div>
          {canManage ? (
            <select
              value={(p as unknown as { ownerId?: string }).ownerId ?? ""}
              onChange={(e) => updateOwner(p.id, e.target.value || null)}
              disabled={isPending}
              className="h-7 px-2 text-[12px] w-[200px]"
            >
              <option value="">—</option>
              {people.map((pn) => (
                <option key={pn.id} value={pn.id}>{pn.name}</option>
              ))}
            </select>
          ) : (
            <span className="text-[12px] text-ink w-[200px]">
              {people.find((pn) => pn.id === (p as unknown as { ownerId?: string }).ownerId)?.name ?? "—"}
            </span>
          )}
        </div>
      ))}
      {projects.length === 0 && <div className="p-10 text-center text-muted text-[12px]">~ no projects ~</div>}
    </div>
  );
}
