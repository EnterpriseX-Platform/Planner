"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { Field, Input, Select, Textarea } from "./ui/Input";
import { TagChip } from "./ui/TagChip";
import { Avatar } from "./ui/Avatar";
import { ROLES, TagDTO, PersonDTO, TaskDTO, CommentDTO, DependencyDTO } from "@/lib/types";
import {
  createTask,
  deleteTask,
  updateTask,
  upsertTag,
  listComments,
  createComment,
  deleteComment as deleteCommentAction,
  createDependency,
  deleteDependency,
  getTaskSnapshot,
  restoreTaskSnapshot,
} from "@/app/actions";
import { useStore } from "@/lib/store";
import { Plus, Trash2, X, ExternalLink } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

type Props = {
  open: boolean;
  onClose: () => void;
  task?: TaskDTO | null;
  people: PersonDTO[];
  tags: TagDTO[];
  tasks?: TaskDTO[];
  dependencies?: DependencyDTO[];
  defaults?: { startAt?: string; endAt?: string; personId?: string; parentId?: string; tagId?: string };
  currentUserId?: string;
  currentRole?: string;
};

type RowAssign = { personId: string; role: string; amount: number };

function toDateInput(iso?: string): string {
  if (!iso) return format(new Date(), "yyyy-MM-dd");
  return format(new Date(iso), "yyyy-MM-dd");
}

export function TaskDialog({ open, onClose, task, people, tags, tasks = [], dependencies = [], defaults, currentUserId, currentRole }: Props) {
  const [isPending, startTransition] = useTransition();
  const editing = !!task;

  const initial = useMemo(
    () => ({
      title: task?.title ?? "",
      description: task?.description ?? "",
      startAt: toDateInput(task?.startAt ?? defaults?.startAt),
      endAt: toDateInput(task?.endAt ?? defaults?.endAt),
      parentId: task?.parentId ?? defaults?.parentId ?? "",
      status: task?.status ?? "TODO",
      assigns: task
        ? task.assignments.map((a) => ({ personId: a.personId, role: a.role, amount: a.amount }))
        : defaults?.personId
        ? [{ personId: defaults.personId, role: "Developer", amount: 100 }]
        : ([] as RowAssign[]),
      tagIds: task
        ? task.tags.map((t) => t.tagId)
        : defaults?.tagId
        ? [defaults.tagId]
        : [],
      storyPoints: task?.storyPoints ?? null,
      complexity: task?.complexity ?? "",
      priority: task?.priority ?? "",
      estimateHours: task?.estimateHours ?? null,
      progress: task?.progress ?? 0,
      planeIssueUrl: task?.planeIssueUrl ?? "",
      planeIssueUrls:
        task?.planeIssueUrls && task.planeIssueUrls.length > 0
          ? [...task.planeIssueUrls]
          : [""],
    }),
    [task, defaults],
  );

  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [startAt, setStartAt] = useState(initial.startAt);
  const [endAt, setEndAt] = useState(initial.endAt);
  const [status, setStatus] = useState(initial.status);
  const [assigns, setAssigns] = useState<RowAssign[]>(initial.assigns);
  const [tagIds, setTagIds] = useState<string[]>(initial.tagIds);
  const [newTag, setNewTag] = useState("");
  const [storyPoints, setStoryPoints] = useState<number | null>(initial.storyPoints);
  const [complexity, setComplexity] = useState<string>(initial.complexity);
  const [priority, setPriority] = useState<string>(initial.priority);
  const [estimateHours, setEstimateHours] = useState<number | null>(initial.estimateHours);
  const [progress, setProgress] = useState<number>(initial.progress);
  const [planeIssueUrl, setPlaneIssueUrl] = useState<string>(initial.planeIssueUrl);
  const [planeIssueUrls, setPlaneIssueUrls] = useState<string[]>(initial.planeIssueUrls);

  // Dependencies
  const initialBlocks = useMemo(
    () => (task ? dependencies.filter((d) => d.fromTaskId === task.id).map((d) => d.toTaskId) : []),
    [task, dependencies],
  );
  const initialBlockedBy = useMemo(
    () => (task ? dependencies.filter((d) => d.toTaskId === task.id).map((d) => d.fromTaskId) : []),
    [task, dependencies],
  );
  const [blocks, setBlocks] = useState<string[]>(initialBlocks);
  const [blockedBy, setBlockedBy] = useState<string[]>(initialBlockedBy);

  useEffect(() => {
    setBlocks(initialBlocks);
    setBlockedBy(initialBlockedBy);
  }, [initialBlocks, initialBlockedBy]);

  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  // Cycle detection for dependency pickers
  const adjacency = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const d of dependencies) {
      if (!m.has(d.fromTaskId)) m.set(d.fromTaskId, new Set());
      m.get(d.fromTaskId)!.add(d.toTaskId);
    }
    return m;
  }, [dependencies]);

  function wouldCycle(from: string, to: string): boolean {
    // Walk forward from `to` and see if we reach `from`.
    const stack = [to];
    const seen = new Set<string>();
    while (stack.length) {
      const cur = stack.pop()!;
      if (cur === from) return true;
      if (seen.has(cur)) continue;
      seen.add(cur);
      const next = adjacency.get(cur);
      if (next) for (const n of next) stack.push(n);
    }
    return false;
  }

  // Dep warning: any blocker ends after this task's start, or blocks-target starts before this end
  const depWarning = useMemo(() => {
    if (!task) return null;
    const sd = new Date(startAt + "T00:00:00Z");
    const ed = new Date(endAt + "T00:00:00Z");
    for (const id of blockedBy) {
      const b = taskMap.get(id);
      if (b && new Date(b.endAt) > sd) return `"${b.title}" ends after this task starts`;
    }
    for (const id of blocks) {
      const b = taskMap.get(id);
      if (b && new Date(b.startAt) < ed) return `This ends after "${b.title}" starts`;
    }
    return null;
  }, [task, blocks, blockedBy, taskMap, startAt, endAt]);

  function addAssign() {
    setAssigns((a) => {
      const next = [...a, { personId: people[0]?.id ?? "", role: "Developer", amount: 0 }];
      return splitEvenly(next);
    });
  }
  function updateAssign(i: number, patch: Partial<RowAssign>) {
    setAssigns((a) => a.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function removeAssign(i: number) {
    setAssigns((a) => splitEvenly(a.filter((_, idx) => idx !== i)));
  }
  function splitEvenly(rows: RowAssign[]): RowAssign[] {
    if (rows.length === 0) return rows;
    const base = Math.floor(100 / rows.length);
    const remainder = 100 - base * rows.length;
    return rows.map((r, i) => ({ ...r, amount: base + (i < remainder ? 1 : 0) }));
  }
  const totalPct = assigns.reduce((s, a) => s + (Number(a.amount) || 0), 0);
  function toggleTag(id: string) {
    setTagIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  async function addNewTag() {
    const name = newTag.trim();
    if (!name) return;
    const existing = tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      if (!tagIds.includes(existing.id)) setTagIds((cur) => [...cur, existing.id]);
    } else {
      const created = await upsertTag(name, {});
      setTagIds((cur) => [...cur, created.id]);
    }
    setNewTag("");
  }

  function save() {
    if (!title.trim()) return;
    const input = {
      title: title.trim(),
      description: description.trim() || null,
      startAt: new Date(startAt + "T00:00:00Z").toISOString(),
      endAt: new Date(endAt + "T00:00:00Z").toISOString(),
      color: null,
      parentId: null,
      status,
      assignments: assigns.filter((a) => a.personId),
      tagIds,
      storyPoints: storyPoints === null || Number.isNaN(storyPoints) ? null : storyPoints,
      complexity: complexity || null,
      priority: priority || null,
      estimateHours:
        estimateHours === null || Number.isNaN(estimateHours) ? null : estimateHours,
      progress: Math.max(0, Math.min(100, Math.round(progress))),
      planeIssueUrl: planeIssueUrl.trim() || null,
      planeIssueUrls: planeIssueUrls.map((u) => u.trim()).filter((u) => u.length > 0),
    };
    startTransition(async () => {
      let id = task?.id;
      if (task) await updateTask(task.id, input);
      else id = await createTask(input);
      // Sync dependencies
      if (id) {
        const curBlocks = new Set(blocks);
        const curBlockedBy = new Set(blockedBy);
        const origBlocks = new Set(initialBlocks);
        const origBlockedBy = new Set(initialBlockedBy);
        for (const to of curBlocks) if (!origBlocks.has(to)) await createDependency(id, to);
        for (const to of origBlocks) if (!curBlocks.has(to)) {
          const dep = dependencies.find((d) => d.fromTaskId === id && d.toTaskId === to);
          if (dep) await deleteDependency(dep.id);
        }
        for (const from of curBlockedBy) if (!origBlockedBy.has(from)) await createDependency(from, id);
        for (const from of origBlockedBy) if (!curBlockedBy.has(from)) {
          const dep = dependencies.find((d) => d.fromTaskId === from && d.toTaskId === id);
          if (dep) await deleteDependency(dep.id);
        }
      }
      onClose();
    });
  }

  function onDelete() {
    if (!task) return;
    if (!confirm(`Delete "${task.title}"?`)) return;
    startTransition(async () => {
      const snap = await getTaskSnapshot(task.id);
      await deleteTask(task.id);
      if (snap) {
        const undo = async () => { await restoreTaskSnapshot(snap); };
        const store = useStore.getState();
        store.pushUndo({ label: `Delete ${task.title}`, undo });
        store.pushToast({ label: `Deleted ${task.title}`, undo });
      }
      onClose();
    });
  }

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={editing ? "Edit task" : "New task"}
      title={editing ? task!.title || "Untitled task" : "Create a task"}
      width={editing ? "max-w-3xl" : "max-w-2xl"}
      footer={
        <>
          {editing && (
            <button
              onClick={onDelete}
              disabled={isPending}
              className="inline-flex items-center gap-1 text-[12px] text-[#8E3A3A] hover:text-[#7A3030]"
            >
              <Trash2 size={12} strokeWidth={1.8} />
              Delete
            </button>
          )}
          <div className="flex-1" />
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={save}
            disabled={isPending || !title.trim()}
          >
            {editing ? "Save" : "Create"}
          </Button>
        </>
      }
    >
      <div className={editing ? "grid grid-cols-[1fr_260px] gap-5" : ""}>
      <div className="space-y-5 min-w-0">
        <Field label="Title" required>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. BPN03 — onboarding flow"
            autoFocus
            className="!h-10 !text-[14.5px] !font-medium"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts">
            <Input type="date" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
          </Field>
          <Field label="Ends">
            <Input type="date" value={endAt} onChange={(e) => setEndAt(e.target.value)} />
          </Field>
        </div>

        <Field label="Notes" hint="Scope, links, context — anything helpful">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add context for this task…"
          />
        </Field>

        {/* Estimation */}
        <div>
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted mb-1.5">
            Estimation
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Story points">
              <Select
                value={storyPoints === null ? "" : String(storyPoints)}
                onChange={(e) =>
                  setStoryPoints(e.target.value === "" ? null : Number(e.target.value))
                }
              >
                <option value="">—</option>
                {[1, 2, 3, 5, 8, 13, 21].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
                <option value="-1">?</option>
              </Select>
            </Field>
            <Field label="Complexity">
              <Select value={complexity} onChange={(e) => setComplexity(e.target.value)}>
                <option value="">—</option>
                <option value="S">S</option>
                <option value="M">M</option>
                <option value="L">L</option>
                <option value="XL">XL</option>
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="">—</option>
                <option value="P0">P0 — Critical</option>
                <option value="P1">P1 — High</option>
                <option value="P2">P2 — Medium</option>
                <option value="P3">P3 — Low</option>
              </Select>
            </Field>
            <Field label="Estimate (hours)">
              <Input
                type="number"
                min={0}
                value={estimateHours ?? ""}
                onChange={(e) =>
                  setEstimateHours(e.target.value === "" ? null : Number(e.target.value))
                }
                placeholder="e.g. 16"
                className="numeric"
              />
            </Field>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-muted">
                Progress
              </span>
              <span className="numeric text-[11px] text-muted">{progress}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-[var(--color-accent)]"
            />
          </div>
          <div className="mt-3">
            <div className="mb-1 flex items-baseline justify-between">
              <span className="text-[11px] font-medium text-muted tracking-tight">
                Plane issue URLs
              </span>
              <button
                type="button"
                onClick={() => setPlaneIssueUrls((u) => [...u, ""])}
                className="inline-flex items-center gap-1 text-[11.5px] text-accent hover:text-accent-deep font-medium"
              >
                <Plus size={11} strokeWidth={2} /> Add link
              </button>
            </div>
            <div className="space-y-1.5">
              {planeIssueUrls.map((url, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <Input
                    value={url}
                    onChange={(e) =>
                      setPlaneIssueUrls((arr) =>
                        arr.map((v, idx) => (idx === i ? e.target.value : v)),
                      )
                    }
                    placeholder="https://plane.so/…"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPlaneIssueUrls((arr) =>
                        arr.length === 1 ? [""] : arr.filter((_, idx) => idx !== i),
                      )
                    }
                    className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted hover:text-[var(--color-danger)] hover:bg-paper-deep transition"
                    aria-label="Remove link"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
            {/* Legacy single URL is still accepted — hidden unless already set */}
            {planeIssueUrl && (
              <div className="mt-2">
                <Field label="Legacy URL">
                  <Input
                    value={planeIssueUrl}
                    onChange={(e) => setPlaneIssueUrl(e.target.value)}
                    placeholder="https://plane.so/…"
                  />
                </Field>
              </div>
            )}
          </div>
        </div>

        {/* Dependencies */}
        <div>
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted mb-1.5">
            Dependencies
          </div>
          <DependencyPickerRow
            label="Blocks"
            values={blocks}
            onAdd={(id) => setBlocks((c) => (c.includes(id) ? c : [...c, id]))}
            onRemove={(id) => setBlocks((c) => c.filter((x) => x !== id))}
            candidates={tasks.filter(
              (t) =>
                t.id !== task?.id &&
                !blocks.includes(t.id) &&
                !blockedBy.includes(t.id) &&
                !(task ? wouldCycle(task.id, t.id) : false),
            )}
            taskMap={taskMap}
            tagMap={tagMap}
          />
          <div className="h-1.5" />
          <DependencyPickerRow
            label="Blocked by"
            values={blockedBy}
            onAdd={(id) => setBlockedBy((c) => (c.includes(id) ? c : [...c, id]))}
            onRemove={(id) => setBlockedBy((c) => c.filter((x) => x !== id))}
            candidates={tasks.filter(
              (t) =>
                t.id !== task?.id &&
                !blocks.includes(t.id) &&
                !blockedBy.includes(t.id) &&
                !(task ? wouldCycle(t.id, task.id) : false),
            )}
            taskMap={taskMap}
            tagMap={tagMap}
          />
          {depWarning && (
            <div className="mt-2 rounded-md border border-[#D9A23A]/50 bg-[#FFF4D6] px-2.5 py-1.5 text-[11.5px] text-[#8A6A1A]">
              Warning: {depWarning}
            </div>
          )}
        </div>

        {/* People */}
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-muted">Assignees</span>
            <div className="flex items-center gap-3">
              {assigns.length > 0 && (
                <>
                  <span
                    className={`text-[11px] numeric font-semibold ${
                      totalPct === 100 ? "text-[#0D7F3F]" : totalPct < 100 ? "text-muted" : "text-[#B8503F]"
                    }`}
                    title="Sum of % across assignees"
                  >
                    Σ {totalPct}%
                  </span>
                  <button
                    onClick={() => setAssigns((a) => splitEvenly(a))}
                    className="text-[11.5px] text-muted hover:text-accent transition"
                    title="Distribute evenly to 100%"
                  >
                    Split evenly
                  </button>
                </>
              )}
              <button
                onClick={addAssign}
                className="inline-flex items-center gap-1 text-[12px] text-accent hover:text-accent-deep font-medium"
              >
                <Plus size={11} strokeWidth={2} /> Add person
              </button>
            </div>
          </div>
          <div className="space-y-2">
            {assigns.length === 0 && (
              <div className="rounded-md border border-dashed hairline bg-white/40 px-3 py-2 text-[12px] text-muted">
                No assignees yet.
              </div>
            )}
            {assigns.map((a, i) => {
              const p = personMap.get(a.personId);
              return (
                <div
                  key={i}
                  className="grid grid-cols-[auto_minmax(0,1fr)_140px_100px_auto] gap-2 items-center"
                >
                  {p && <Avatar name={p.name} color={p.color} size={28} />}
                  {!p && <div className="w-7 h-7 rounded-full bg-paper-deep" />}
                  <Select
                    value={a.personId}
                    onChange={(e) => updateAssign(i, { personId: e.target.value })}
                  >
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                  <Select value={a.role} onChange={(e) => updateAssign(i, { role: e.target.value })}>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                  <div className="relative">
                    <Input
                      type="number"
                      min={0}
                      max={200}
                      value={a.amount}
                      onChange={(e) => updateAssign(i, { amount: Number(e.target.value) })}
                      className="pr-7 text-right numeric"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted text-[11.5px]">%</span>
                  </div>
                  <button
                    onClick={() => removeAssign(i)}
                    className="text-muted-soft hover:text-[#8E3A3A] transition p-1 rounded-md"
                    aria-label="Remove"
                  >
                    <X size={14} strokeWidth={1.8} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tags */}
        <div>
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted mb-1.5">Tags</div>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {tagIds.length === 0 && (
              <span className="text-[12px] text-muted">No tags yet</span>
            )}
            {tagIds.map((id) => {
              const t = tagMap.get(id);
              if (!t) return null;
              return (
                <TagChip
                  key={id}
                  name={t.name}
                  color={t.color}
                  kind={t.kind}
                  selected
                  onRemove={() => toggleTag(id)}
                />
              );
            })}
          </div>
          <div className="grid grid-cols-[1fr_1fr] gap-2">
            <Select value="" onChange={(e) => e.target.value && toggleTag(e.target.value)}>
              <option value="">Pick an existing tag…</option>
              {tags
                .filter((t) => !tagIds.includes(t.id))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.kind ? ` — ${t.kind}` : ""}
                  </option>
                ))}
            </Select>
            <Input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addNewTag();
                }
              }}
              placeholder="Or type a new one + Enter"
            />
          </div>
        </div>

        {/* Status */}
        <div>
          <div className="text-[11px] uppercase tracking-wider font-semibold text-muted mb-1.5">Status</div>
          <div className="inline-flex items-center rounded-md border hairline bg-white/60 p-0.5">
            {(["TODO", "DOING", "DONE"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`h-7 px-3 text-[12px] rounded font-medium transition ${
                  status === s ? "bg-ink text-paper" : "text-muted hover:text-ink"
                }`}
              >
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {task?.planeIssueUrl && (
          <div>
            <a
              href={task.planeIssueUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[12px] text-accent inline-flex items-center gap-1 hover:underline"
            >
              <ExternalLink size={11} /> View in Plane
            </a>
          </div>
        )}
      </div>

      {editing && task && (
        <Discussion
          taskId={task.id}
          people={people}
          currentUserId={currentUserId}
          currentRole={currentRole}
        />
      )}
      </div>
    </Modal>
  );
}

function Discussion({
  taskId,
  people,
  currentUserId,
  currentRole,
}: {
  taskId: string;
  people: PersonDTO[];
  currentUserId?: string;
  currentRole?: string;
}) {
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [body, setBody] = useState("");
  const [isPending, startTx] = useTransition();
  const [loading, setLoading] = useState(true);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionQ, setMentionQ] = useState("");

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listComments(taskId)
      .then((r) => {
        if (!cancelled) setComments(r as CommentDTO[]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  function refresh() {
    listComments(taskId).then((r) => setComments(r as CommentDTO[]));
  }

  function submit() {
    const b = body.trim();
    if (!b) return;
    startTx(async () => {
      await createComment(taskId, b);
      setBody("");
      refresh();
    });
  }

  function canDelete(c: CommentDTO) {
    if (!currentUserId) return false;
    if (c.authorUserId === currentUserId) return true;
    const rank = { OWNER: 5, ADMIN: 4, MANAGER: 3, MEMBER: 2, VIEWER: 1 } as Record<string, number>;
    return (rank[currentRole || ""] ?? 0) >= rank.ADMIN;
  }

  const mentionCandidates = useMemo(() => {
    const q = mentionQ.toLowerCase();
    return people.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 5);
  }, [mentionQ, people]);

  return (
    <aside className="border-l hairline-soft pl-4 -mr-1">
      <div className="text-[10.5px] uppercase tracking-wider font-semibold text-muted mb-2">
        Discussion
      </div>
      <div className="space-y-3 max-h-[360px] overflow-auto pr-1">
        {loading && <div className="text-[12px] text-muted">Loading…</div>}
        {!loading && comments.length === 0 && (
          <div className="text-[12px] text-muted">No comments yet.</div>
        )}
        {comments.map((c) => (
          <div key={c.id} className="text-[12.5px]">
            <div className="flex items-baseline gap-1.5">
              <span className="font-semibold text-ink">{c.authorName}</span>
              <span className="text-[10.5px] text-muted">
                {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
              </span>
              {canDelete(c) && (
                <button
                  onClick={() => {
                    if (!confirm("Delete comment?")) return;
                    startTx(async () => {
                      await deleteCommentAction(c.id);
                      refresh();
                    });
                  }}
                  className="ml-auto text-muted hover:text-[#8E3A3A]"
                  title="Delete"
                >
                  <Trash2 size={11} />
                </button>
              )}
            </div>
            <div className="text-ink whitespace-pre-wrap leading-relaxed">
              {renderCommentBody(c.body, personMap)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 pt-3 border-t hairline-soft relative">
        <Textarea
          value={body}
          onChange={(e) => {
            const v = e.target.value;
            setBody(v);
            const m = v.slice(0, (e.target as HTMLTextAreaElement).selectionStart || v.length).match(/@(\w*)$/);
            if (m) {
              setMentionQ(m[1]);
              setMentionOpen(true);
            } else {
              setMentionOpen(false);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Write a comment… @mention to tag someone"
          className="!min-h-[60px] text-[12.5px]"
        />
        {mentionOpen && mentionCandidates.length > 0 && (
          <div className="absolute z-20 top-full mt-1 left-0 w-full rounded-md border hairline bg-paper shadow-sm">
            {mentionCandidates.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setBody((b) => b.replace(/@(\w*)$/, `@${p.id} `));
                  setMentionOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-[12.5px] text-ink hover:bg-paper-deep text-left"
              >
                <Avatar name={p.name} color={p.color} size={16} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        )}
        <div className="mt-2 flex items-center justify-end">
          <Button size="sm" variant="primary" onClick={submit} disabled={isPending || !body.trim()}>
            Comment
          </Button>
        </div>
      </div>
    </aside>
  );
}

function DependencyPickerRow({
  label,
  values,
  onAdd,
  onRemove,
  candidates,
  taskMap,
  tagMap,
}: {
  label: string;
  values: string[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  candidates: TaskDTO[];
  taskMap: Map<string, TaskDTO>;
  tagMap: Map<string, TagDTO>;
}) {
  const openTask = useStore((s) => s.openTask);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const filtered = candidates
    .filter((t) => t.title.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 8);
  return (
    <div className="flex items-start gap-2">
      <div className="text-[11.5px] text-muted w-20 shrink-0 pt-1">{label}</div>
      <div className="flex-1 flex flex-wrap gap-1 items-center">
        {values.map((id) => {
          const t = taskMap.get(id);
          if (!t) return null;
          const tag = t.tags[0]?.tag;
          const color = tag?.color ?? "#9B8EE6";
          return (
            <span
              key={id}
              className="inline-flex items-center gap-1 rounded-md border hairline bg-white/70 pl-1.5 pr-1 py-0.5 text-[11.5px]"
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ background: color }}
              />
              <button
                onClick={() => openTask(id)}
                className="text-ink hover:text-accent truncate max-w-[180px]"
              >
                {t.title}
              </button>
              <button
                onClick={() => onRemove(id)}
                className="text-muted hover:text-[#8E3A3A]"
              >
                <X size={11} />
              </button>
            </span>
          );
        })}
        <div className="relative">
          <button
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded-md border border-dashed hairline px-1.5 py-0.5 text-[11.5px] text-muted hover:text-accent"
          >
            <Plus size={11} /> add
          </button>
          {open && (
            <div className="absolute z-30 top-full mt-1 left-0 w-64 rounded-md border hairline bg-paper shadow-sm p-1">
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search task…"
                className="w-full h-7 px-2 rounded bg-paper-deep/40 text-[12px] focus:outline-none mb-1"
              />
              <div className="max-h-[200px] overflow-auto">
                {filtered.length === 0 && (
                  <div className="px-2 py-1.5 text-[11.5px] text-muted">
                    No matches
                  </div>
                )}
                {filtered.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      onAdd(t.id);
                      setOpen(false);
                      setQ("");
                    }}
                    className="block w-full text-left px-2 py-1 rounded text-[12px] hover:bg-paper-deep truncate"
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {/* keep tagMap param alive for ts */}
        <span className="hidden" aria-hidden data-tag-count={tagMap.size} />
      </div>
    </div>
  );
}

function renderCommentBody(body: string, personMap: Map<string, PersonDTO>) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  const rx = /@([A-Za-z0-9_-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(body)) !== null) {
    if (m.index > last) parts.push(body.slice(last, m.index));
    const id = m[1];
    const p = personMap.get(id);
    if (p) {
      parts.push(
        <span
          key={m.index}
          className="inline-flex items-center gap-1 bg-accent-soft text-accent-ink rounded px-1 py-0.5 mx-0.5 text-[11.5px]"
        >
          <Avatar name={p.name} color={p.color} size={12} />
          {p.name}
        </span>,
      );
    } else {
      parts.push(<span key={m.index}>@{id}</span>);
    }
    last = m.index + m[0].length;
  }
  if (last < body.length) parts.push(body.slice(last));
  return parts;
}
