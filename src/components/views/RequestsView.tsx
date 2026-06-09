"use client";
import { useState, useTransition, useMemo } from "react";
import { format, addDays } from "date-fns";
import { Check, X, Plus, Send, Clock, Trash2 } from "lucide-react";
import type { PersonDTO, ProjectDTO } from "@/lib/types";
import type { RequestDTO } from "@/app/actions-org";
import { createRequest, deleteRequest, updateRequestStatus } from "@/app/actions-org";
import { useStore } from "@/lib/store";

type Props = {
  requests: RequestDTO[];
  projects: ProjectDTO[];
  people: PersonDTO[];
  skills: { id: string; name: string; category: string | null }[];
  canApprove: boolean;
};

const PRIORITY_COLORS = {
  LOW:    { bg: "var(--color-muted-soft)", text: "var(--color-muted)" },
  MED:    { bg: "var(--color-accent-soft)", text: "var(--color-accent)" },
  HIGH:   { bg: "var(--color-warn-soft)", text: "var(--color-warn)" },
  URGENT: { bg: "var(--color-danger-soft)", text: "var(--color-danger)" },
};

const STATUS_COLORS = {
  PENDING:   { bg: "var(--color-warn-soft)", text: "var(--color-warn)", label: "pending" },
  APPROVED:  { bg: "var(--color-ok-soft)", text: "var(--color-ok)", label: "approved" },
  PARTIAL:   { bg: "var(--color-accent-soft)", text: "var(--color-accent)", label: "partial" },
  REJECTED:  { bg: "var(--color-danger-soft)", text: "var(--color-danger)", label: "rejected" },
  CANCELLED: { bg: "var(--color-paper-deep)", text: "var(--color-muted)", label: "cancelled" },
};

export function RequestsView({ requests, projects, people, skills, canApprove }: Props) {
  const pushToast = useStore((s) => s.pushToast);
  const [formOpen, setFormOpen] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    if (filter === "ALL") return requests;
    return requests.filter((r) => r.status === filter);
  }, [requests, filter]);

  const counts = useMemo(() => {
    return {
      ALL: requests.length,
      PENDING: requests.filter((r) => r.status === "PENDING").length,
      APPROVED: requests.filter((r) => r.status === "APPROVED").length,
      REJECTED: requests.filter((r) => r.status === "REJECTED").length,
    };
  }, [requests]);

  return (
    <div className="h-full flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b hairline">
        <div className="flex items-center gap-0.5 border hairline bg-paper-deep p-0.5">
          {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`h-6 px-2.5 text-[11px] font-semibold transition ${
                filter === s ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper hover:text-ink"
              }`}
            >
              {s.toLowerCase()}
              <span className="ml-1 opacity-60">{counts[s]}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="h-7 px-3 inline-flex items-center gap-1.5 bg-accent text-paper text-[11.5px] font-semibold hover:bg-accent-deep transition"
        >
          <Plus size={12} strokeWidth={2.4} />
          new request
        </button>
      </div>

      {/* List */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {filtered.length === 0 && (
          <div className="p-16 text-center text-muted text-[12px]">
            <div className="mb-2 text-[11px] uppercase tracking-[0.18em]">~ nothing here ~</div>
            <button onClick={() => setFormOpen(true)} className="text-accent underline">
              create a request
            </button>
          </div>
        )}
        <div className="divide-y divide-[var(--color-rule-soft)]">
          {filtered.map((r) => {
            const pc = PRIORITY_COLORS[r.priority];
            const sc = STATUS_COLORS[r.status];
            return (
              <div key={r.id} className="px-4 py-3 hover:bg-paper-deep/40 transition group">
                <div className="flex items-start gap-3">
                  <span
                    className="mt-0.5 px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wider shrink-0"
                    style={{ background: pc.bg, color: pc.text }}
                  >
                    {r.priority}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[13px] font-semibold text-ink">{r.title}</span>
                      <span className="text-[10.5px] text-muted">#{r.id.slice(-6)}</span>
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-muted flex items-center gap-2 flex-wrap">
                      <span>{r.count}× <span className="text-ink-soft">{r.role}</span></span>
                      <span className="text-muted-soft">·</span>
                      <span className="text-accent">{r.allocationPct}%</span>
                      <span className="text-muted-soft">·</span>
                      <span>
                        {format(new Date(r.startAt), "MMM d")} → {format(new Date(r.endAt), "MMM d")}
                      </span>
                      {r.flexDays > 0 && (
                        <>
                          <span className="text-muted-soft">·</span>
                          <span>±{r.flexDays}d flex</span>
                        </>
                      )}
                      {r.projectName && (
                        <>
                          <span className="text-muted-soft">·</span>
                          <span className="text-ink-soft">{r.projectName}</span>
                        </>
                      )}
                    </div>
                    {r.skills.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {r.skills.map((s) => (
                          <span key={s.id} className="text-[10px] px-1.5 py-px bg-paper-deep text-muted border hairline">
                            {s.name}
                          </span>
                        ))}
                      </div>
                    )}
                    {r.note && (
                      <div className="mt-1.5 text-[11.5px] text-muted-soft italic">&ldquo;{r.note}&rdquo;</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className="px-2 py-1 text-[10.5px] font-semibold lowercase"
                      style={{ background: sc.bg, color: sc.text }}
                    >
                      {sc.label}
                    </span>
                    {canApprove && r.status === "PENDING" && (
                      <>
                        <button
                          onClick={() => startTransition(async () => {
                            try { await updateRequestStatus(r.id, "REJECTED"); pushToast({ label: "rejected" }); }
                            catch (e) { pushToast({ label: (e as Error).message }); }
                          })}
                          className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-[var(--color-danger)] hover:bg-paper-deep transition opacity-0 group-hover:opacity-100"
                          title="Reject"
                        >
                          <X size={12} />
                        </button>
                        <button
                          onClick={() => startTransition(async () => {
                            try { await deleteRequest(r.id); pushToast({ label: "deleted" }); }
                            catch (e) { pushToast({ label: (e as Error).message }); }
                          })}
                          className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-[var(--color-danger)] hover:bg-paper-deep transition opacity-0 group-hover:opacity-100"
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="statusline">
        <span className="seg-bg">requests</span>
        <span>{filter.toLowerCase()} · {filtered.length}</span>
        <span className="ml-auto opacity-70">
          {canApprove ? "approve via drag on /plan" : "submit a request then wait for planner"}
        </span>
      </div>

      {formOpen && (
        <RequestForm
          projects={projects}
          people={people}
          skills={skills}
          onClose={() => setFormOpen(false)}
          onSubmit={(data) => {
            startTransition(async () => {
              try {
                await createRequest(data);
                pushToast({ label: "request submitted" });
                setFormOpen(false);
              } catch (e) {
                pushToast({ label: `failed: ${(e as Error).message}` });
              }
            });
          }}
          busy={isPending}
        />
      )}
    </div>
  );
}

function RequestForm({
  projects, people, skills, onClose, onSubmit, busy,
}: {
  projects: ProjectDTO[];
  people: PersonDTO[];
  skills: { id: string; name: string; category: string | null }[];
  onClose: () => void;
  onSubmit: (data: Parameters<typeof createRequest>[0]) => void;
  busy: boolean;
}) {
  const today = new Date();
  const [title, setTitle] = useState("");
  const [role, setRole] = useState("");
  const [allocationPct, setAllocationPct] = useState(50);
  const [durationDays, setDurationDays] = useState(21);
  const [flexDays, setFlexDays] = useState(7);
  const [startAt, setStartAt] = useState(format(today, "yyyy-MM-dd"));
  const [priority, setPriority] = useState<"LOW" | "MED" | "HIGH" | "URGENT">("MED");
  const [projectId, setProjectId] = useState<string>("");
  const [preferredPersonId, setPreferredPersonId] = useState<string>("");
  const [note, setNote] = useState("");
  const [skillIds, setSkillIds] = useState<Set<string>>(new Set());

  const canSubmit = title.trim() && role.trim() && durationDays > 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    const start = new Date(startAt);
    const end = addDays(start, durationDays - 1);
    onSubmit({
      title: title.trim(),
      role: role.trim(),
      allocationPct,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      flexDays,
      priority,
      projectId: projectId || null,
      preferredPersonId: preferredPersonId || null,
      note: note.trim() || undefined,
      skillIds: [...skillIds],
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-paper/60 backdrop-blur-[2px] flex items-start justify-center pt-16" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[580px] bg-paper border hairline elev-3 p-5 slide-up"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10.5px] uppercase tracking-[0.18em] text-muted">// new request</div>
            <h2 className="text-[16px] font-semibold text-ink mt-0.5">request resource</h2>
          </div>
          <button type="button" onClick={onClose} className="h-7 w-7 border hairline text-muted hover:text-ink hover:bg-paper-deep">
            <X size={12} className="mx-auto" />
          </button>
        </div>

        <div className="space-y-3 text-[12.5px]">
          <div>
            <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Build onboarding flow for ACME"
              className="w-full h-8 px-2 text-[12px]"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">role</label>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Frontend Dev"
                className="w-full h-8 px-2 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">project (optional)</label>
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-full h-8 px-2 text-[12px]">
                <option value="">—</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">allocation %</label>
              <input
                type="number"
                value={allocationPct}
                onChange={(e) => setAllocationPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                min={0}
                max={100}
                className="w-full h-8 px-2 text-[12px] numeric"
              />
            </div>
            <div>
              <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">duration (d)</label>
              <input
                type="number"
                value={durationDays}
                onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value) || 1))}
                min={1}
                className="w-full h-8 px-2 text-[12px] numeric"
              />
            </div>
            <div>
              <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">flex (± days)</label>
              <input
                type="number"
                value={flexDays}
                onChange={(e) => setFlexDays(Math.max(0, Number(e.target.value) || 0))}
                min={0}
                className="w-full h-8 px-2 text-[12px] numeric"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">start</label>
              <input type="date" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="w-full h-8 px-2 text-[12px]" />
            </div>
            <div>
              <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">preferred person (optional)</label>
              <select value={preferredPersonId} onChange={(e) => setPreferredPersonId(e.target.value)} className="w-full h-8 px-2 text-[12px]">
                <option value="">—</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">priority</label>
            <div className="flex gap-1">
              {(["LOW", "MED", "HIGH", "URGENT"] as const).map((p) => {
                const isActive = priority === p;
                const c = PRIORITY_COLORS[p];
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`h-7 px-3 text-[11px] font-semibold transition border hairline ${
                      isActive ? "" : "text-muted hover:text-ink"
                    }`}
                    style={isActive ? { background: c.bg, color: c.text } : {}}
                  >
                    {p.toLowerCase()}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">required skills</label>
            <div className="flex flex-wrap gap-1">
              {skills.map((s) => {
                const on = skillIds.has(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      const next = new Set(skillIds);
                      if (on) next.delete(s.id); else next.add(s.id);
                      setSkillIds(next);
                    }}
                    className={`h-6 px-2 text-[10.5px] border hairline ${
                      on ? "bg-accent text-paper border-accent" : "text-muted hover:text-ink"
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
              {skills.length === 0 && <span className="text-[11px] text-muted">~ no skills defined ~</span>}
            </div>
          </div>
          <div>
            <label className="block text-[10.5px] uppercase tracking-[0.14em] text-muted mb-1">note (optional)</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="context, constraints, must-haves…"
              className="w-full px-2 py-1.5 text-[12px]"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 mt-5 pt-4 border-t hairline">
          <button type="button" onClick={onClose} className="h-8 px-3 border hairline text-[12px] text-muted hover:text-ink hover:bg-paper-deep">
            cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit || busy}
            className="h-8 px-4 bg-accent text-paper text-[12px] font-semibold hover:bg-accent-deep disabled:opacity-40 inline-flex items-center gap-1.5"
          >
            <Send size={11} strokeWidth={2.4} />
            {busy ? "submitting…" : "submit request"}
          </button>
        </div>
      </form>
    </div>
  );
}
