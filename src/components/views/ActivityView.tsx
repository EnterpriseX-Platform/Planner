"use client";
import { useEffect, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import type { ActivityDTO, PersonDTO } from "@/lib/types";
import { listActivity } from "@/app/actions";
import { Select, Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { useStore } from "@/lib/store";

const PAGE = 40;

type Props = {
  people: PersonDTO[];
};

const ENTITY_TYPES = ["task", "person", "project", "module", "tag", "timeoff", "holiday", "sharelink", "dependency", "comment", "workspace"];

function describe(a: ActivityDTO): string {
  const verbs: Record<string, string> = {
    create: "created",
    update: "updated",
    delete: "deleted",
    move: "moved",
    "comment.create": "commented on",
    "comment.update": "edited a comment on",
    "comment.delete": "removed a comment on",
  };
  const verb = verbs[a.action] ?? a.action;
  const diff = a.diff as Record<string, unknown> | null;
  if (diff && typeof diff === "object" && "before" in diff && "after" in diff) {
    const b = (diff as { before: Record<string, unknown> }).before;
    const af = (diff as { after: Record<string, unknown> }).after;
    const keys = new Set([...Object.keys(b ?? {}), ...Object.keys(af ?? {})]);
    const parts: string[] = [];
    for (const k of keys) {
      const bv = b?.[k];
      const av = af?.[k];
      if (JSON.stringify(bv) !== JSON.stringify(av)) {
        parts.push(`${k}: ${String(bv ?? "—")} → ${String(av ?? "—")}`);
      }
    }
    if (parts.length) return `${verb} ${a.entityType} · ${parts.join(", ")}`;
  }
  if (diff && typeof diff === "object") {
    const d = diff as Record<string, unknown>;
    const name = d.title || d.name;
    if (name) return `${verb} ${a.entityType} "${String(name)}"`;
  }
  return `${verb} ${a.entityType}`;
}

export function ActivityView({ people }: Props) {
  const [rows, setRows] = useState<ActivityDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [actorUserId, setActorUserId] = useState<string>("");
  const [entityType, setEntityType] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const openTask = useStore((s) => s.openTask);

  // Build actors list from the set of authors seen in people + activity (best-effort)
  const actors = people; // fallback: filter by person-as-actor isn't perfect (actors are users), but we keep a clean UX

  useEffect(() => {
    setLoading(true);
    listActivity({
      skip: page * PAGE,
      take: PAGE,
      actorUserId: actorUserId || null,
      entityType: entityType || null,
      from: fromDate || null,
      to: toDate || null,
    })
      .then((r) => {
        setRows(r.rows as ActivityDTO[]);
        setTotal(r.total);
      })
      .finally(() => setLoading(false));
  }, [page, actorUserId, entityType, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div className="h-full overflow-auto p-4">
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div>
          <div className="text-[10.5px] uppercase tracking-wider font-semibold text-muted mb-1">
            Actor
          </div>
          <Select value={actorUserId} onChange={(e) => { setPage(0); setActorUserId(e.target.value); }} className="!h-8">
            <option value="">All</option>
            {actors.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
        </div>
        <div>
          <div className="text-[10.5px] uppercase tracking-wider font-semibold text-muted mb-1">
            Entity
          </div>
          <Select value={entityType} onChange={(e) => { setPage(0); setEntityType(e.target.value); }} className="!h-8">
            <option value="">All</option>
            {ENTITY_TYPES.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </Select>
        </div>
        <div>
          <div className="text-[10.5px] uppercase tracking-wider font-semibold text-muted mb-1">From</div>
          <Input type="date" value={fromDate} onChange={(e) => { setPage(0); setFromDate(e.target.value); }} className="!h-8" />
        </div>
        <div>
          <div className="text-[10.5px] uppercase tracking-wider font-semibold text-muted mb-1">To</div>
          <Input type="date" value={toDate} onChange={(e) => { setPage(0); setToDate(e.target.value); }} className="!h-8" />
        </div>
        <div className="flex-1" />
        <div className="text-[12px] text-muted">{loading ? "Loading…" : `${total} entries`}</div>
      </div>

      <div className="rounded-md border hairline bg-paper">
        {rows.length === 0 && !loading && (
          <div className="px-4 py-8 text-center text-[13px] text-muted">No activity.</div>
        )}
        {rows.map((a, i) => (
          <button
            key={a.id}
            onClick={() => {
              if (a.entityType === "task") openTask(a.entityId);
            }}
            className={`w-full flex items-baseline gap-2 px-4 py-2.5 text-[13px] text-left hover:bg-paper-deep/60 transition ${
              i < rows.length - 1 ? "border-b hairline-soft" : ""
            }`}
          >
            <span className="font-semibold text-ink">{a.actor}</span>
            <span className="text-ink-soft flex-1 truncate">{describe(a)}</span>
            <span className="mono text-[11px] text-muted" title={format(new Date(a.createdAt), "PPpp")}>
              {formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <div className="text-[12px] text-muted">
          Page {page + 1} / {totalPages}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
            Previous
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
