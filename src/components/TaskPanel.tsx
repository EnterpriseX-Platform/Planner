"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  X, Trash2, ExternalLink, Calendar as CalIcon, Clock, GripVertical,
  CircleDot, Circle, CheckCircle2, Plus,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import type { TaskDTO, PersonDTO, TagDTO, DependencyDTO, CommentDTO } from "@/lib/types";
import { Avatar } from "./ui/Avatar";
import { TagChip } from "./ui/TagChip";
import { Textarea } from "./ui/Input";
import {
  updateTask,
  deleteTask,
  getTaskSnapshot,
  restoreTaskSnapshot,
  listComments,
  createComment,
  deleteComment as deleteCommentAction,
} from "@/app/actions";
import { useStore } from "@/lib/store";

type Props = {
  task: TaskDTO;
  people: PersonDTO[];
  tags: TagDTO[];
  tasks: TaskDTO[];
  dependencies: DependencyDTO[];
  currentUserId?: string;
  currentRole?: string;
  onClose: () => void;
};

const STATUS: { key: string; label: string; Icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>; fg: string; bg: string }[] = [
  { key: "TODO",  label: "Todo",  Icon: Circle,        fg: "var(--color-muted)",     bg: "var(--color-paper-deep)" },
  { key: "DOING", label: "Doing", Icon: CircleDot,     fg: "var(--color-accent)",    bg: "var(--color-accent-soft)" },
  { key: "DONE",  label: "Done",  Icon: CheckCircle2,  fg: "var(--color-ok)",        bg: "var(--color-ok-soft)" },
];

const PRIORITY_META: Record<string, { label: string; fg: string; bg: string }> = {
  P0: { label: "P0 · Critical", fg: "#fff",              bg: "var(--color-danger)" },
  P1: { label: "P1 · High",     fg: "#fff",              bg: "var(--color-warn)" },
  P2: { label: "P2 · Medium",   fg: "var(--color-accent-ink)", bg: "var(--color-accent-soft)" },
  P3: { label: "P3 · Low",      fg: "var(--color-muted)",      bg: "var(--color-paper-deep)" },
};

function toDateInput(iso: string) { return format(new Date(iso), "yyyy-MM-dd"); }

export function TaskPanel({
  task, people, tags, tasks, dependencies, currentUserId, currentRole, onClose,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const openTask = useStore((s) => s.openTask);
  const pushUndo = useStore((s) => s.pushUndo);
  const pushToast = useStore((s) => s.pushToast);

  const [title, setTitle] = useState(task.title);
  const [titleEditing, setTitleEditing] = useState(false);
  const [description, setDescription] = useState(task.description ?? "");
  const [descEditing, setDescEditing] = useState(false);
  const [status, setStatus] = useState(task.status);
  const [priority, setPriority] = useState(task.priority ?? "");
  const [progress, setProgress] = useState(task.progress);
  const [startAt, setStartAt] = useState(toDateInput(task.startAt));
  const [endAt, setEndAt] = useState(toDateInput(task.endAt));

  // Keep local state in sync if task changes (switching tasks keeps panel mounted)
  useEffect(() => {
    setTitle(task.title);
    setDescription(task.description ?? "");
    setStatus(task.status);
    setPriority(task.priority ?? "");
    setProgress(task.progress);
    setStartAt(toDateInput(task.startAt));
    setEndAt(toDateInput(task.endAt));
  }, [task.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const blocks = dependencies.filter((d) => d.fromTaskId === task.id).map((d) => d.toTaskId);
  const blockedBy = dependencies.filter((d) => d.toTaskId === task.id).map((d) => d.fromTaskId);

  function persist(patch: Partial<{ title: string; description: string | null; status: string; priority: string; progress: number; startAt: string; endAt: string }>) {
    const next = {
      title: patch.title ?? title,
      description: patch.description !== undefined ? patch.description : description,
      startAt: new Date((patch.startAt ?? startAt) + "T00:00:00Z").toISOString(),
      endAt: new Date((patch.endAt ?? endAt) + "T00:00:00Z").toISOString(),
      status: patch.status ?? status,
      priority: (patch.priority ?? priority) || null,
      progress: patch.progress ?? progress,
      color: task.color,
      parentId: task.parentId,
      storyPoints: task.storyPoints,
      complexity: task.complexity,
      estimateHours: task.estimateHours,
      planeIssueUrl: task.planeIssueUrl,
      planeIssueUrls: task.planeIssueUrls,
      assignments: task.assignments.map((a) => ({ personId: a.personId, role: a.role, amount: a.amount })),
      tagIds: task.tags.map((t) => t.tagId),
    };
    startTransition(async () => {
      await updateTask(task.id, next);
    });
  }

  function onDelete() {
    if (!confirm(`Delete "${task.title}"?`)) return;
    startTransition(async () => {
      const snap = await getTaskSnapshot(task.id);
      await deleteTask(task.id);
      if (snap) {
        const undo = async () => { await restoreTaskSnapshot(snap); };
        pushUndo({ label: `Delete ${task.title}`, undo });
        pushToast({ label: `Deleted ${task.title}`, undo });
      }
      onClose();
    });
  }

  const curStatus = STATUS.find((s) => s.key === status) ?? STATUS[0];
  const prio = priority ? PRIORITY_META[priority] : null;

  return (
    <>
      {/* Backdrop — subtle, dismissable */}
      <div
        className="fixed inset-0 z-30 fade-in"
        style={{ background: "rgba(6,8,14,0.18)" }}
        onClick={onClose}
      />
      {/* Panel */}
      <aside
        className="fixed top-[60px] right-0 bottom-0 w-[440px] z-40 flex flex-col bg-paper border-l hairline rounded-l-xl elev-3 slide-right overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center gap-2 px-4 h-[52px] border-b hairline shrink-0">
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <StatusPill
              status={curStatus}
              onCycle={() => {
                const order = ["TODO", "DOING", "DONE"];
                const next = order[(order.indexOf(status) + 1) % order.length];
                setStatus(next);
                persist({ status: next });
              }}
            />
            {prio && (
              <span
                className="inline-flex items-center h-6 px-2 rounded text-[11px] font-semibold tracking-tight"
                style={{ color: prio.fg, background: prio.bg }}
              >
                {prio.label}
              </span>
            )}
            <span className="mono text-[10.5px] text-muted truncate">
              {task.id.slice(-6).toUpperCase()}
            </span>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-paper-deep transition"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-5">
          {/* Title — click to edit */}
          <div>
            {titleEditing ? (
              <input
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  setTitleEditing(false);
                  if (title.trim() && title !== task.title) persist({ title: title.trim() });
                  else setTitle(task.title);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLInputElement).blur(); }
                  if (e.key === "Escape") { setTitle(task.title); setTitleEditing(false); }
                }}
                className="w-full text-[22px] font-semibold tracking-[-0.015em] text-ink bg-transparent focus:outline-none border-b-2 border-accent pb-0.5"
              />
            ) : (
              <button
                onClick={() => setTitleEditing(true)}
                className="w-full text-left text-[22px] font-semibold tracking-[-0.015em] text-ink leading-[1.2] hover:text-accent-ink transition"
              >
                {title || "Untitled"}
              </button>
            )}
          </div>

          {/* Meta grid */}
          <div className="grid grid-cols-2 gap-3">
            <MetaField icon={<CalIcon size={12} />} label="Starts">
              <input
                type="date"
                value={startAt}
                onChange={(e) => { setStartAt(e.target.value); }}
                onBlur={() => { if (startAt !== toDateInput(task.startAt)) persist({ startAt }); }}
                className="w-full h-7 px-2 rounded bg-paper-deep text-[12.5px] text-ink numeric focus:outline-none focus:ring-1 focus:ring-accent border hairline"
              />
            </MetaField>
            <MetaField icon={<CalIcon size={12} />} label="Ends">
              <input
                type="date"
                value={endAt}
                onChange={(e) => { setEndAt(e.target.value); }}
                onBlur={() => { if (endAt !== toDateInput(task.endAt)) persist({ endAt }); }}
                className="w-full h-7 px-2 rounded bg-paper-deep text-[12.5px] text-ink numeric focus:outline-none focus:ring-1 focus:ring-accent border hairline"
              />
            </MetaField>
          </div>

          {/* Assignees */}
          {task.assignments.length > 0 && (
            <Section label="Assignees">
              <div className="flex flex-wrap items-center gap-2">
                {task.assignments.map((a) => {
                  const p = personMap.get(a.personId);
                  if (!p) return null;
                  return (
                    <div
                      key={a.id}
                      className="inline-flex items-center gap-1.5 rounded-full border hairline bg-paper-deep pl-0.5 pr-2 py-0.5 text-[12px]"
                    >
                      <Avatar name={p.name} color={p.color} size={22} />
                      <span className="text-ink font-medium">{p.name}</span>
                      <span className="mono text-[10px] text-muted">{a.role} · {a.amount}%</span>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}

          {/* Tags */}
          {task.tags.length > 0 && (
            <Section label="Tags">
              <div className="flex flex-wrap gap-1.5">
                {task.tags.map((tt) => {
                  const t = tagMap.get(tt.tagId);
                  if (!t) return null;
                  return <TagChip key={t.id} name={t.name} color={t.color} kind={t.kind} selected />;
                })}
              </div>
            </Section>
          )}

          {/* Progress */}
          <Section label="Progress">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                onMouseUp={() => persist({ progress })}
                onTouchEnd={() => persist({ progress })}
                className="flex-1 accent-[var(--color-accent)]"
              />
              <span className="mono text-[12px] text-ink w-10 text-right numeric">{progress}%</span>
            </div>
          </Section>

          {/* Description */}
          <Section label="Notes">
            {descEditing ? (
              <Textarea
                autoFocus
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => {
                  setDescEditing(false);
                  if (description !== (task.description ?? "")) persist({ description: description.trim() || null });
                }}
                placeholder="Scope, context, links…"
                className="!min-h-[96px] text-[13px]"
              />
            ) : (
              <button
                onClick={() => setDescEditing(true)}
                className="w-full text-left rounded-md border border-dashed hairline bg-paper-deep/40 px-3 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap hover:border-[var(--color-muted-soft)] transition text-ink-soft min-h-[52px]"
              >
                {description || <span className="text-muted">Click to add notes…</span>}
              </button>
            )}
          </Section>

          {/* Plane links */}
          {(task.planeIssueUrls?.length || task.planeIssueUrl) && (
            <Section label="Links">
              <div className="space-y-1.5">
                {task.planeIssueUrl && (
                  <LinkRow href={task.planeIssueUrl} />
                )}
                {task.planeIssueUrls?.map((u, i) => <LinkRow key={i} href={u} />)}
              </div>
            </Section>
          )}

          {/* Dependencies */}
          {(blocks.length > 0 || blockedBy.length > 0) && (
            <Section label="Dependencies">
              {blocks.length > 0 && (
                <div className="mb-2">
                  <div className="text-[10.5px] uppercase tracking-[0.1em] text-muted mb-1">Blocks</div>
                  <div className="flex flex-wrap gap-1.5">
                    {blocks.map((id) => {
                      const t = taskMap.get(id);
                      if (!t) return null;
                      return (
                        <button
                          key={id}
                          onClick={() => openTask(id)}
                          className="inline-flex items-center gap-1 rounded-md border hairline bg-paper-deep px-2 py-0.5 text-[11.5px] text-ink hover:border-accent transition"
                        >
                          <GripVertical size={10} className="text-muted" />
                          <span className="max-w-[240px] truncate">{t.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {blockedBy.length > 0 && (
                <div>
                  <div className="text-[10.5px] uppercase tracking-[0.1em] text-muted mb-1">Blocked by</div>
                  <div className="flex flex-wrap gap-1.5">
                    {blockedBy.map((id) => {
                      const t = taskMap.get(id);
                      if (!t) return null;
                      return (
                        <button
                          key={id}
                          onClick={() => openTask(id)}
                          className="inline-flex items-center gap-1 rounded-md border hairline bg-paper-deep px-2 py-0.5 text-[11.5px] text-ink hover:border-accent transition"
                        >
                          <GripVertical size={10} className="text-muted" />
                          <span className="max-w-[240px] truncate">{t.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </Section>
          )}

          {/* Discussion */}
          <Discussion
            taskId={task.id}
            people={people}
            currentUserId={currentUserId}
            currentRole={currentRole}
          />

          {/* Trail */}
          <div className="pt-3 flex items-center gap-2 text-[10.5px] text-muted">
            <Clock size={11} />
            <span>Updated {formatDistanceToNow(new Date(task.updatedAt), { addSuffix: true })}</span>
            <span className="mx-1">·</span>
            <span>Created {format(new Date(task.createdAt), "MMM d, yyyy")}</span>
          </div>
        </div>

        {/* Footer — delete + priority quick-picker */}
        <div className="shrink-0 border-t hairline px-4 h-[52px] flex items-center justify-between bg-paper-deep/60">
          <button
            onClick={onDelete}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] transition"
          >
            <Trash2 size={12.5} strokeWidth={2} />
            Delete
          </button>
          <div className="flex items-center gap-1">
            {(["P0", "P1", "P2", "P3", ""] as const).map((p) => (
              <button
                key={p || "none"}
                onClick={() => { setPriority(p); persist({ priority: p }); }}
                className={[
                  "h-7 px-2 rounded text-[11px] font-semibold mono tracking-tight transition",
                  priority === p
                    ? "bg-ink text-paper"
                    : "text-muted hover:text-ink hover:bg-paper",
                ].join(" ")}
                title={p ? PRIORITY_META[p].label : "No priority"}
              >
                {p || "—"}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}

function StatusPill({
  status, onCycle,
}: {
  status: { key: string; label: string; Icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>; fg: string; bg: string };
  onCycle: () => void;
}) {
  const Icon = status.Icon;
  return (
    <button
      onClick={onCycle}
      className="inline-flex items-center gap-1.5 h-7 px-2 rounded-md text-[11.5px] font-semibold transition hover:brightness-105"
      style={{ color: status.fg, background: status.bg }}
      title="Click to cycle status"
    >
      <Icon size={12} strokeWidth={2.2} />
      {status.label}
    </button>
  );
}

function MetaField({
  icon, label, children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-1 text-[10.5px] uppercase tracking-[0.1em] font-semibold text-muted mb-1">
        <span className="text-muted-soft">{icon}</span>
        {label}
      </div>
      {children}
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-[0.1em] font-semibold text-muted mb-1.5">
        {label}
      </div>
      {children}
    </div>
  );
}

function LinkRow({ href }: { href: string }) {
  let label = href;
  try {
    const u = new URL(href);
    label = u.hostname.replace(/^www\./, "") + u.pathname;
    if (label.length > 56) label = label.slice(0, 55) + "…";
  } catch {}
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2 rounded-md border hairline bg-paper-deep px-2.5 py-1.5 text-[12px] text-ink hover:border-accent hover:text-accent-ink transition"
    >
      <ExternalLink size={11.5} strokeWidth={1.8} className="text-muted" />
      <span className="truncate">{label}</span>
    </a>
  );
}

function Discussion({
  taskId, people, currentUserId, currentRole,
}: {
  taskId: string;
  people: PersonDTO[];
  currentUserId?: string;
  currentRole?: string;
}) {
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [isPending, startTx] = useTransition();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listComments(taskId)
      .then((r) => { if (!cancelled) setComments(r as CommentDTO[]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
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

  return (
    <Section label={`Discussion · ${comments.length}`}>
      <div className="space-y-3">
        {loading && <div className="text-[12px] text-muted">Loading…</div>}
        {!loading && comments.length === 0 && (
          <div className="text-[12px] text-muted">No comments yet.</div>
        )}
        {comments.map((c) => {
          const person = people.find((p) => p.name === c.authorName);
          return (
            <div key={c.id} className="flex gap-2">
              <Avatar name={c.authorName} color={person?.color ?? null} size={22} />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[12.5px] font-semibold text-ink">{c.authorName}</span>
                  <span className="text-[10.5px] text-muted">
                    {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
                  </span>
                  {canDelete(c) && (
                    <button
                      onClick={() => {
                        if (!confirm("Delete comment?")) return;
                        startTx(async () => { await deleteCommentAction(c.id); refresh(); });
                      }}
                      className="ml-auto text-muted hover:text-[var(--color-danger)]"
                      title="Delete"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
                <div className="text-[12.5px] text-ink-soft whitespace-pre-wrap leading-relaxed">
                  {c.body}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Write a comment… ⌘↵ to send"
          className="!min-h-[60px] text-[12.5px]"
        />
        <div className="mt-2 flex items-center justify-end gap-2">
          <span className="text-[10.5px] text-muted">⌘↵ to send</span>
          <button
            onClick={submit}
            disabled={isPending || !body.trim()}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-accent text-white text-[12px] font-semibold hover:bg-accent-deep transition disabled:opacity-50"
          >
            <Plus size={11} strokeWidth={2.2} />
            Comment
          </button>
        </div>
      </div>
    </Section>
  );
}
