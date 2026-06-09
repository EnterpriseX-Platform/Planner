"use client";
import { useEffect, useState, useTransition } from "react";
import { Modal } from "./ui/Modal";
import { Input, Select } from "./ui/Input";
import { Button } from "./ui/Button";
import { PersonDTO, ProjectDTO, TagDTO, TimeOffDTO, HolidayDTO } from "@/lib/types";
import { Avatar } from "./ui/Avatar";
import { TagChip } from "./ui/TagChip";
import { Plus, Pencil, Trash2, Check, X, ChevronRight, Copy } from "lucide-react";
import { format } from "date-fns";
import {
  createPerson,
  deletePerson,
  deleteTag,
  updatePerson,
  upsertTag,
  updateTag,
  createProject,
  updateProject,
  deleteProject,
  createModule,
  updateModule,
  deleteModule,
  createTimeOff,
  deleteTimeOff,
  createHoliday,
  deleteHoliday,
  listShareLinks,
  createShareLink,
  deleteShareLink,
} from "@/app/actions";

type Props = {
  open: boolean;
  onClose: () => void;
  people: PersonDTO[];
  tags: TagDTO[];
  projects: ProjectDTO[];
  timeOffs: TimeOffDTO[];
  holidays: HolidayDTO[];
  canShare?: boolean;
};

type Tab = "people" | "projects" | "tags" | "timeoff" | "holidays" | "share" | "import";

export function ManageDrawer({ open, onClose, people, tags, projects, timeOffs, holidays, canShare }: Props) {
  const [tab, setTab] = useState<Tab>("people");
  const [isPending, start] = useTransition();
  const [newPerson, setNewPerson] = useState("");
  const [newTag, setNewTag] = useState("");
  const [newTagKind, setNewTagKind] = useState("");
  const [newProject, setNewProject] = useState("");

  const baseTabs: { k: Tab; label: string }[] = [
    { k: "people", label: "People" },
    { k: "projects", label: "Projects" },
    { k: "tags", label: "Tags" },
    { k: "timeoff", label: "Time-off" },
    { k: "holidays", label: "Holidays" },
    { k: "import", label: "Import" },
  ];
  const tabs = canShare ? [...baseTabs, { k: "share" as Tab, label: "Share" }] : baseTabs;

  return (
    <Modal open={open} onClose={onClose} eyebrow="Manage" title="Workspace settings" width="max-w-2xl">
      <div className="flex items-center gap-1 mb-4 flex-wrap">
        {tabs.map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={`text-[13px] font-semibold px-2 pb-1.5 border-b-2 transition ${
              tab === t.k
                ? "text-ink border-accent"
                : "text-muted border-transparent hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "people" && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="Add someone…"
              value={newPerson}
              onChange={(e) => setNewPerson(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const n = newPerson.trim();
                  if (!n) return;
                  start(async () => {
                    await createPerson({ name: n });
                    setNewPerson("");
                  });
                }
              }}
            />
            <Button
              variant="primary"
              onClick={() => {
                const n = newPerson.trim();
                if (!n) return;
                start(async () => {
                  await createPerson({ name: n });
                  setNewPerson("");
                });
              }}
              disabled={isPending || !newPerson.trim()}
            >
              <Plus size={13} /> Add
            </Button>
          </div>
          <div className="rounded-lg border hairline bg-white/50 max-h-[360px] overflow-auto">
            {people.map((p, i) => (
              <PersonRow
                key={p.id}
                person={p}
                isPending={isPending}
                start={start}
                divider={i < people.length - 1}
              />
            ))}
          </div>
        </div>
      )}

      {tab === "projects" && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="New project…"
              value={newProject}
              onChange={(e) => setNewProject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const n = newProject.trim();
                  if (!n) return;
                  start(async () => {
                    await createProject({ name: n });
                    setNewProject("");
                  });
                }
              }}
            />
            <Button
              variant="primary"
              onClick={() => {
                const n = newProject.trim();
                if (!n) return;
                start(async () => {
                  await createProject({ name: n });
                  setNewProject("");
                });
              }}
              disabled={isPending || !newProject.trim()}
            >
              <Plus size={13} /> Add
            </Button>
          </div>
          <div className="rounded-lg border hairline bg-white/50 max-h-[420px] overflow-auto">
            {projects.length === 0 && (
              <div className="px-4 py-8 text-center text-[13px] text-muted">
                No projects yet — add one above.
              </div>
            )}
            {projects.map((p, i) => (
              <ProjectRow
                key={p.id}
                project={p}
                isPending={isPending}
                start={start}
                divider={i < projects.length - 1}
              />
            ))}
          </div>
        </div>
      )}

      {tab === "tags" && (
        <div className="space-y-3">
          <div className="grid grid-cols-[1fr_140px_auto] gap-2">
            <Input
              placeholder="New tag…"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
            />
            <Select value={newTagKind} onChange={(e) => setNewTagKind(e.target.value)}>
              <option value="">kind…</option>
              <option value="lead">lead group</option>
              <option value="project">project</option>
              <option value="module">module</option>
              <option value="team">team</option>
            </Select>
            <Button
              variant="primary"
              onClick={() => {
                const n = newTag.trim();
                if (!n) return;
                start(async () => {
                  await upsertTag(n, { kind: newTagKind || null });
                  setNewTag("");
                  setNewTagKind("");
                });
              }}
              disabled={isPending || !newTag.trim()}
            >
              <Plus size={13} /> Add
            </Button>
          </div>
          <div className="rounded-lg border hairline bg-white/50 max-h-[360px] overflow-auto">
            {tags.map((t, i) => (
              <TagRow
                key={t.id}
                tag={t}
                people={people}
                isPending={isPending}
                start={start}
                divider={i < tags.length - 1}
              />
            ))}
          </div>
        </div>
      )}

      {tab === "timeoff" && (
        <TimeOffPanel people={people} timeOffs={timeOffs} isPending={isPending} start={start} />
      )}
      {tab === "holidays" && (
        <HolidaysPanel holidays={holidays} isPending={isPending} start={start} />
      )}
      {tab === "share" && canShare && <SharePanel />}
      {tab === "import" && <ImportPanel />}
    </Modal>
  );
}

function TimeOffPanel({
  people,
  timeOffs,
  isPending,
  start,
}: {
  people: PersonDTO[];
  timeOffs: TimeOffDTO[];
  isPending: boolean;
  start: (fn: () => void) => void;
}) {
  const [personId, setPersonId] = useState(people[0]?.id ?? "");
  const [type, setType] = useState("LEAVE");
  const [startAt, setStartAt] = useState(format(new Date(), "yyyy-MM-dd"));
  const [endAt, setEndAt] = useState(format(new Date(), "yyyy-MM-dd"));
  const [note, setNote] = useState("");
  const personMap = new Map(people.map((p) => [p.id, p]));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[140px_120px_1fr_1fr_auto] gap-2 items-end">
        <Select value={personId} onChange={(e) => setPersonId(e.target.value)} className="!h-8">
          {people.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </Select>
        <Select value={type} onChange={(e) => setType(e.target.value)} className="!h-8">
          <option value="LEAVE">Leave</option>
          <option value="SICK">Sick</option>
          <option value="TRAINING">Training</option>
          <option value="OTHER">Other</option>
        </Select>
        <Input type="date" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="!h-8" />
        <Input type="date" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="!h-8" />
        <Button
          variant="primary"
          size="sm"
          disabled={isPending || !personId}
          onClick={() => {
            start(async () => {
              await createTimeOff({
                personId,
                type,
                startAt: new Date(startAt + "T00:00:00Z").toISOString(),
                endAt: new Date(endAt + "T23:59:59Z").toISOString(),
                note: note || null,
              });
              setNote("");
            });
          }}
        >
          <Plus size={12} /> Add
        </Button>
      </div>
      <Input
        placeholder="Note (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="!h-8"
      />
      <div className="rounded-lg border hairline bg-white/50 max-h-[360px] overflow-auto">
        {timeOffs.length === 0 && (
          <div className="px-4 py-8 text-center text-[13px] text-muted">No time-off entries.</div>
        )}
        {timeOffs.map((to, i) => {
          const p = personMap.get(to.personId);
          return (
            <div
              key={to.id}
              className={`flex items-center gap-3 px-3 py-2 ${
                i < timeOffs.length - 1 ? "border-b hairline-soft" : ""
              }`}
            >
              {p && <Avatar name={p.name} color={p.color} size={22} />}
              <div className="flex-1 min-w-0">
                <div className="text-[13px] text-ink truncate">
                  <span className="font-semibold">{p?.name ?? "Unknown"}</span>
                  <span className="mx-1.5 text-muted">·</span>
                  <span className="mono text-[11px] uppercase text-muted">{to.type}</span>
                </div>
                <div className="text-[11.5px] text-muted numeric">
                  {format(new Date(to.startAt), "MMM d")} – {format(new Date(to.endAt), "MMM d, yyyy")}
                  {to.note ? ` · ${to.note}` : ""}
                </div>
              </div>
              <button
                disabled={isPending}
                onClick={() => {
                  if (!confirm("Delete this time-off entry?")) return;
                  start(async () => {
                    await deleteTimeOff(to.id);
                  });
                }}
                className="text-muted hover:text-[#8E3A3A] p-1.5 rounded-md"
              >
                <Trash2 size={12} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HolidaysPanel({
  holidays,
  isPending,
  start,
}: {
  holidays: HolidayDTO[];
  isPending: boolean;
  start: (fn: () => void) => void;
}) {
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [name, setName] = useState("");

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[160px_1fr_auto] gap-2">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="!h-8" />
        <Input
          placeholder="Holiday name…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="!h-8"
        />
        <Button
          variant="primary"
          size="sm"
          disabled={isPending || !name.trim()}
          onClick={() => {
            start(async () => {
              await createHoliday({
                date: new Date(date + "T00:00:00Z").toISOString(),
                name: name.trim(),
              });
              setName("");
            });
          }}
        >
          <Plus size={12} /> Add
        </Button>
      </div>
      <div className="rounded-lg border hairline bg-white/50 max-h-[360px] overflow-auto">
        {holidays.length === 0 && (
          <div className="px-4 py-8 text-center text-[13px] text-muted">No holidays yet.</div>
        )}
        {holidays.map((h, i) => (
          <div
            key={h.id}
            className={`flex items-center gap-3 px-3 py-2 ${
              i < holidays.length - 1 ? "border-b hairline-soft" : ""
            }`}
          >
            <div className="w-[100px] text-[12px] numeric text-muted">
              {format(new Date(h.date), "EEE, MMM d")}
            </div>
            <div className="flex-1 text-[13px] text-ink">{h.name}</div>
            <button
              disabled={isPending}
              onClick={() => {
                if (!confirm(`Delete holiday "${h.name}"?`)) return;
                start(async () => {
                  await deleteHoliday(h.id);
                });
              }}
              className="text-muted hover:text-[#8E3A3A] p-1.5 rounded-md"
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

type ShareRow = {
  id: string;
  token: string;
  createdAt: string;
  expiresAt: string | null;
  scope?: { kind?: string } | null;
};

function SharePanel() {
  const [rows, setRows] = useState<ShareRow[]>([]);
  const [isPending, start] = useTransition();
  const [basePath, setBasePath] = useState("");
  const [kind, setKind] = useState<"web" | "ical">("web");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBasePath(window.location.origin);
    }
    refresh();
  }, []);

  function refresh() {
    listShareLinks().then((r) => setRows(r as ShareRow[]));
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12.5px] text-muted flex-1">
          {kind === "web"
            ? "Anyone with the link can view a read-only Timeline + Workload."
            : "iCal feed — subscribe in Calendar/Outlook for live-updating events."}
        </div>
        <div className="inline-flex items-center rounded-md border hairline bg-white/60 p-0.5">
          {(["web", "ical"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`h-6 px-2 text-[11px] rounded font-semibold ${
                kind === k ? "bg-ink text-paper" : "text-muted hover:text-ink"
              }`}
            >
              {k === "web" ? "Web" : "iCal"}
            </button>
          ))}
        </div>
        <Button
          variant="primary"
          size="sm"
          disabled={isPending}
          onClick={() => {
            start(async () => {
              await createShareLink({ scope: { kind } });
              refresh();
            });
          }}
        >
          <Plus size={12} /> New link
        </Button>
      </div>
      <div className="rounded-lg border hairline bg-white/50 max-h-[360px] overflow-auto">
        {rows.length === 0 && (
          <div className="px-4 py-8 text-center text-[13px] text-muted">No share links yet.</div>
        )}
        {rows.map((r, i) => {
          const isIcal = r.scope?.kind === "ical";
          const url = isIcal
            ? `${basePath}/share/ical/${r.token}.ics`
            : `${basePath}/share/${r.token}`;
          return (
            <div
              key={r.id}
              className={`flex items-center gap-2 px-3 py-2 ${
                i < rows.length - 1 ? "border-b hairline-soft" : ""
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`mono text-[9.5px] font-semibold px-1 rounded uppercase ${
                      isIcal ? "bg-accent/15 text-accent" : "bg-paper-deep text-muted"
                    }`}
                  >
                    {isIcal ? "iCal" : "Web"}
                  </span>
                  <div className="text-[12.5px] text-ink truncate mono">{url}</div>
                </div>
                <div className="text-[11px] text-muted numeric">
                  created {format(new Date(r.createdAt), "MMM d, yyyy")}
                </div>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(url);
                }}
                className="text-muted hover:text-ink p-1.5 rounded-md"
                title="Copy URL"
              >
                <Copy size={12} />
              </button>
              <button
                disabled={isPending}
                onClick={() => {
                  if (!confirm("Revoke this share link?")) return;
                  start(async () => {
                    await deleteShareLink(r.id);
                    refresh();
                  });
                }}
                className="text-muted hover:text-[#8E3A3A] p-1.5 rounded-md"
              >
                <Trash2 size={12} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PersonRow({
  person,
  isPending,
  start,
  divider,
}: {
  person: PersonDTO;
  isPending: boolean;
  start: (fn: () => void) => void;
  divider: boolean;
}) {
  const [name, setName] = useState(person.name);
  const [editing, setEditing] = useState(false);
  return (
    <div
      className={`flex items-center gap-3 px-3 py-2 ${divider ? "border-b hairline-soft" : ""}`}
    >
      <Avatar name={person.name} color={person.color} size={26} />
      {editing ? (
        <Input value={name} onChange={(e) => setName(e.target.value)} className="!h-8 flex-1" />
      ) : (
        <div className="flex-1 text-[13px] text-ink">{person.name}</div>
      )}
      <div className="flex items-center gap-0.5">
        {editing ? (
          <>
            <IconBtn
              onClick={() =>
                start(async () => {
                  await updatePerson(person.id, { name });
                  setEditing(false);
                })
              }
              disabled={isPending}
              intent="ok"
            >
              <Check size={13} />
            </IconBtn>
            <IconBtn
              onClick={() => {
                setName(person.name);
                setEditing(false);
              }}
            >
              <X size={13} />
            </IconBtn>
          </>
        ) : (
          <>
            <IconBtn onClick={() => setEditing(true)}>
              <Pencil size={12} />
            </IconBtn>
            <IconBtn
              intent="danger"
              onClick={() => {
                if (!confirm(`Remove ${person.name}?`)) return;
                start(async () => {
                  await deletePerson(person.id);
                });
              }}
            >
              <Trash2 size={12} />
            </IconBtn>
          </>
        )}
      </div>
    </div>
  );
}

function TagRow({
  tag,
  people,
  isPending,
  start,
  divider,
}: {
  tag: TagDTO;
  people: PersonDTO[];
  isPending: boolean;
  start: (fn: () => void) => void;
  divider: boolean;
}) {
  const [name, setName] = useState(tag.name);
  const [kind, setKind] = useState(tag.kind ?? "");
  const [leadIds, setLeadIds] = useState<string[]>(tag.leadIds);
  const [editing, setEditing] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const leads = people.filter((p) => tag.leadIds.includes(p.id));
  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 ${divider ? "border-b hairline-soft" : ""}`}
    >
      {editing ? (
        <>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="!h-8 w-36" />
          <Select value={kind} onChange={(e) => setKind(e.target.value)} className="!h-8 w-28">
            <option value="">kind</option>
            <option value="lead">lead group</option>
            <option value="project">project</option>
            <option value="module">module</option>
            <option value="team">team</option>
          </Select>
          <div className="relative">
            <button
              onClick={() => setPickOpen((o) => !o)}
              className="h-8 px-2.5 rounded-md border hairline bg-white/70 text-[12px] text-ink inline-flex items-center gap-1.5"
            >
              {leadIds.length === 0
                ? "choose leads"
                : `${leadIds.length} lead${leadIds.length === 1 ? "" : "s"}`}
            </button>
            {pickOpen && (
              <div className="absolute z-30 top-full mt-1 right-0 w-64 max-h-60 overflow-auto rounded-lg border hairline bg-paper shadow-lg p-1">
                {people.map((p) => {
                  const sel = leadIds.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 px-2 py-1.5 text-[12.5px] rounded-md hover:bg-paper-deep cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={sel}
                        onChange={() =>
                          setLeadIds((cur) =>
                            sel ? cur.filter((x) => x !== p.id) : [...cur, p.id],
                          )
                        }
                      />
                      <Avatar name={p.name} color={p.color} size={18} />
                      <span>{p.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <TagChip name={tag.name} color={tag.color} kind={tag.kind} selected />
          {tag.kind && (
            <span className="text-[10px] uppercase tracking-wider text-muted font-semibold">
              {tag.kind === "lead" ? "led group" : tag.kind}
            </span>
          )}
          {leads.length > 0 && (
            <span className="text-[11px] text-muted truncate inline-flex items-center gap-1">
              · led by
              <span className="inline-flex -space-x-1 ml-1">
                {leads.slice(0, 3).map((p) => (
                  <Avatar key={p.id} name={p.name} color={p.color} size={16} />
                ))}
              </span>
              <span className="text-ink-soft">
                {leads.map((p) => p.name).join(", ")}
              </span>
            </span>
          )}
        </div>
      )}
      <div className="flex-1" />
      <div className="flex items-center gap-0.5">
        {editing ? (
          <>
            <IconBtn
              intent="ok"
              onClick={() =>
                start(async () => {
                  await updateTag(tag.id, {
                    name,
                    kind: kind || null,
                    leadPersonIds: leadIds,
                  });
                  setEditing(false);
                  setPickOpen(false);
                })
              }
              disabled={isPending}
            >
              <Check size={13} />
            </IconBtn>
            <IconBtn
              onClick={() => {
                setName(tag.name);
                setKind(tag.kind ?? "");
                setLeadIds(tag.leadIds);
                setPickOpen(false);
                setEditing(false);
              }}
            >
              <X size={13} />
            </IconBtn>
          </>
        ) : (
          <>
            <IconBtn onClick={() => setEditing(true)}>
              <Pencil size={12} />
            </IconBtn>
            <IconBtn
              intent="danger"
              onClick={() => {
                if (!confirm(`Delete tag "${tag.name}"?`)) return;
                start(async () => {
                  await deleteTag(tag.id);
                });
              }}
            >
              <Trash2 size={12} />
            </IconBtn>
          </>
        )}
      </div>
    </div>
  );
}

function ProjectRow({
  project,
  isPending,
  start,
  divider,
}: {
  project: ProjectDTO;
  isPending: boolean;
  start: (fn: () => void) => void;
  divider: boolean;
}) {
  const [name, setName] = useState(project.name);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(project.modules.length > 0);
  const [newModule, setNewModule] = useState("");
  const [planeOpen, setPlaneOpen] = useState(false);
  const [planeWs, setPlaneWs] = useState(project.planeWorkspace ?? "");
  const [planeId, setPlaneId] = useState(project.planeProjectId ?? "");
  const hasPlane = !!project.planeWorkspace && !!project.planeProjectId;

  return (
    <div className={divider ? "border-b hairline-soft" : ""}>
      <div className="flex items-center gap-2 px-3 py-2">
        <button
          onClick={() => setExpanded((x) => !x)}
          className="h-6 w-6 inline-flex items-center justify-center rounded text-muted hover:text-ink"
        >
          <ChevronRight
            size={13}
            className={`transition ${expanded ? "rotate-90" : ""}`}
          />
        </button>
        {editing ? (
          <Input value={name} onChange={(e) => setName(e.target.value)} className="!h-8 w-56" />
        ) : (
          <>
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: project.color ?? "var(--color-muted-soft)" }}
            />
            <div className="flex-1 text-[13px] font-semibold text-ink inline-flex items-center gap-1.5">
              {project.name}
              {hasPlane && (
                <span className="mono text-[9.5px] font-semibold px-1 rounded bg-accent/15 text-accent uppercase">
                  Plane
                </span>
              )}
            </div>
          </>
        )}
        <div className="relative">
          <button
            onClick={() => setPlaneOpen((o) => !o)}
            className="h-6 px-1.5 text-[11px] rounded border hairline text-muted hover:text-accent hover:border-accent/40 inline-flex items-center gap-1"
            title="Link to Plane project"
          >
            ⇄ Plane
          </button>
          {planeOpen && (
            <div className="absolute z-30 top-full mt-1 right-0 w-64 rounded-md border hairline bg-paper shadow-sm p-2 space-y-2">
              <Input
                value={planeWs}
                onChange={(e) => setPlaneWs(e.target.value)}
                placeholder="Workspace slug"
                className="!h-8 text-[12px]"
              />
              <Input
                value={planeId}
                onChange={(e) => setPlaneId(e.target.value)}
                placeholder="Project ID"
                className="!h-8 text-[12px]"
              />
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPlaneWs(project.planeWorkspace ?? "");
                    setPlaneId(project.planeProjectId ?? "");
                    setPlaneOpen(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isPending}
                  onClick={() => {
                    start(async () => {
                      await updateProject(project.id, {
                        planeWorkspace: planeWs.trim() || null,
                        planeProjectId: planeId.trim() || null,
                      });
                      setPlaneOpen(false);
                    });
                  }}
                >
                  Save
                </Button>
              </div>
            </div>
          )}
        </div>
        <span className="text-[11px] text-muted numeric">
          {project.modules.length} {project.modules.length === 1 ? "module" : "modules"}
        </span>
        <div className="flex items-center gap-0.5">
          {editing ? (
            <>
              <IconBtn
                intent="ok"
                disabled={isPending}
                onClick={() =>
                  start(async () => {
                    await updateProject(project.id, { name });
                    setEditing(false);
                  })
                }
              >
                <Check size={13} />
              </IconBtn>
              <IconBtn
                onClick={() => {
                  setName(project.name);
                  setEditing(false);
                }}
              >
                <X size={13} />
              </IconBtn>
            </>
          ) : (
            <>
              <IconBtn onClick={() => setEditing(true)}>
                <Pencil size={12} />
              </IconBtn>
              <IconBtn
                intent="danger"
                onClick={() => {
                  if (!confirm(`Delete project "${project.name}" and its modules?`)) return;
                  start(async () => {
                    await deleteProject(project.id);
                  });
                }}
              >
                <Trash2 size={12} />
              </IconBtn>
            </>
          )}
        </div>
      </div>
      {expanded && (
        <div className="pl-10 pr-3 pb-3 space-y-1.5">
          {project.modules.map((m) => (
            <ModuleRow key={m.id} module={m} isPending={isPending} start={start} />
          ))}
          <div className="flex items-center gap-2 pt-1">
            <Input
              placeholder={`+ Add module to ${project.name}…`}
              value={newModule}
              onChange={(e) => setNewModule(e.target.value)}
              className="!h-8 text-[12.5px]"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const n = newModule.trim();
                  if (!n) return;
                  start(async () => {
                    await createModule({ projectId: project.id, name: n });
                    setNewModule("");
                  });
                }
              }}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const n = newModule.trim();
                if (!n) return;
                start(async () => {
                  await createModule({ projectId: project.id, name: n });
                  setNewModule("");
                });
              }}
              disabled={isPending || !newModule.trim()}
            >
              <Plus size={12} /> Add
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ModuleRow({
  module,
  isPending,
  start,
}: {
  module: { id: string; name: string; color: string | null };
  isPending: boolean;
  start: (fn: () => void) => void;
}) {
  const [name, setName] = useState(module.name);
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-md bg-paper-deep/50 px-3 py-1.5">
      <span className="text-muted text-[11px]">└─</span>
      {editing ? (
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="!h-7 text-[12.5px]"
        />
      ) : (
        <div className="flex-1 text-[12.5px] text-ink">{module.name}</div>
      )}
      <div className="flex items-center gap-0.5">
        {editing ? (
          <>
            <IconBtn
              intent="ok"
              disabled={isPending}
              onClick={() =>
                start(async () => {
                  await updateModule(module.id, { name });
                  setEditing(false);
                })
              }
            >
              <Check size={12} />
            </IconBtn>
            <IconBtn
              onClick={() => {
                setName(module.name);
                setEditing(false);
              }}
            >
              <X size={12} />
            </IconBtn>
          </>
        ) : (
          <>
            <IconBtn onClick={() => setEditing(true)}>
              <Pencil size={11} />
            </IconBtn>
            <IconBtn
              intent="danger"
              onClick={() => {
                if (!confirm(`Delete module "${module.name}"?`)) return;
                start(async () => {
                  await deleteModule(module.id);
                });
              }}
            >
              <Trash2 size={11} />
            </IconBtn>
          </>
        )}
      </div>
    </div>
  );
}

function ImportPanel() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onPick(f: File | null) {
    setFile(f);
    setMsg(null);
    if (!f) {
      setPreview(null);
      return;
    }
    const text = await f.text();
    const lines = text.split(/\r?\n/).slice(0, 6).filter(Boolean);
    setPreview(lines.map((l) => l.split(",")));
  }

  async function submit() {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch("/api/import/tasks", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) setMsg(data.error || "Failed");
      else {
        setMsg(`Imported ${data.created} task${data.created === 1 ? "" : "s"}.`);
        setFile(null);
        setPreview(null);
        window.location.reload();
      }
    } catch (e) {
      setMsg(String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="text-[12.5px] text-muted">
        CSV columns: <span className="mono">title, description, start, end, status, priority, storyPoints, complexity, estimateHours, progress, assignees, tags</span>.
        Assignees: <span className="mono">Name:Role:Amount|Name:Role:Amount</span>. Tags: <span className="mono">name|name</span>.
      </div>
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        className="block text-[12px]"
      />
      {preview && (
        <div className="rounded-md border hairline bg-white/50 overflow-auto max-h-[180px]">
          <table className="w-full text-[11.5px]">
            <tbody>
              {preview.map((r, i) => (
                <tr key={i} className={i === 0 ? "font-semibold text-ink" : "text-muted"}>
                  {r.map((c, j) => (
                    <td key={j} className="px-2 py-1 border-b hairline-soft truncate max-w-[160px]">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex items-center gap-2">
        <Button
          variant="primary"
          size="sm"
          disabled={!file || busy}
          onClick={submit}
        >
          {busy ? "Importing…" : "Import"}
        </Button>
        {msg && <span className="text-[12px] text-muted">{msg}</span>}
      </div>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  disabled,
  intent = "default",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  intent?: "default" | "ok" | "danger";
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`h-7 w-7 inline-flex items-center justify-center rounded-md transition ${
        intent === "ok"
          ? "text-[#2F5A42] hover:bg-[#CFE0D3]/50"
          : intent === "danger"
          ? "text-muted hover:text-[#8E3A3A] hover:bg-[#F2CEC9]/50"
          : "text-muted hover:text-ink hover:bg-paper-deep"
      } disabled:opacity-40`}
    >
      {children}
    </button>
  );
}
