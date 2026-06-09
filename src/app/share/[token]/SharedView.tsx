"use client";
import { useState } from "react";
import type { PersonDTO, TaskDTO } from "@/lib/types";
import { WorkloadView } from "@/components/views/WorkloadView";

type Props = {
  workspaceName: string;
  tasks: TaskDTO[];
  people: PersonDTO[];
};

export default function SharedView({ workspaceName, tasks, people }: Props) {
  const [tab, setTab] = useState<"workload" | "list">("workload");
  return (
    <div className="h-screen flex flex-col bg-paper">
      <header className="h-[44px] shrink-0 flex items-center gap-3 px-4 border-b hairline bg-paper">
        <div
          className="h-4 w-4 rounded-[3px]"
          style={{
            background:
              "linear-gradient(135deg, var(--color-accent) 0%, var(--color-accent-ink) 100%)",
          }}
        />
        <span className="text-[13px] font-semibold text-ink tracking-tight">Planner</span>
        <span className="text-muted-soft">/</span>
        <span className="text-[12.5px] text-muted">
          Shared by <span className="text-ink font-medium">{workspaceName}</span>
        </span>
        <span className="ml-auto text-[11px] mono text-muted bg-paper-deep rounded px-1.5 py-0.5">
          read-only
        </span>
      </header>
      <div className="h-[36px] shrink-0 flex items-center px-4 border-b hairline bg-paper">
        {(["workload", "list"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={[
              "tab-underline relative h-[35px] inline-flex items-center gap-1.5 px-3 text-[12.5px] transition",
              tab === t ? "text-ink font-medium" : "text-muted hover:text-ink",
            ].join(" ")}
            data-active={tab === t}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        {tab === "workload" ? (
          <WorkloadView tasks={tasks} people={people} tags={[]} />
        ) : (
          <div className="h-full overflow-auto p-4">
            <div className="rounded-md border hairline bg-paper">
              {tasks.map((t, i) => (
                <div
                  key={t.id}
                  className={`flex items-baseline gap-2 px-4 py-2 text-[13px] ${
                    i < tasks.length - 1 ? "border-b hairline-soft" : ""
                  }`}
                >
                  <span className="font-medium text-ink">{t.title}</span>
                  <span className="mono text-[11px] text-muted numeric">
                    {t.startAt.slice(0, 10)} → {t.endAt.slice(0, 10)}
                  </span>
                  <span className="ml-auto text-[11px] text-muted">
                    {t.assignments.map((a) => a.person.name).join(", ")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
