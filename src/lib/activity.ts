import { prisma } from "@/lib/prisma";

export type ActivityAction =
  | "create"
  | "update"
  | "delete"
  | "move"
  | "comment.create"
  | "comment.update"
  | "comment.delete";

export type ActivityEntity =
  | "task"
  | "person"
  | "project"
  | "module"
  | "tag"
  | "timeoff"
  | "holiday"
  | "workspace"
  | "comment"
  | "sharelink"
  | "dependency";

export async function logActivity(
  workspaceId: string,
  actorUserId: string,
  action: string,
  entityType: string,
  entityId: string,
  diff?: unknown,
) {
  try {
    await prisma.activityLog.create({
      data: {
        workspaceId,
        actorUserId,
        action,
        entityType,
        entityId,
        diff: (diff as never) ?? undefined,
      },
    });
  } catch (e) {
    // non-fatal
    console.warn("[activity] failed to log", e);
  }
}

/** Compute a concise diff between two shallow objects. Only includes differing keys. */
export function diffObject<T extends Record<string, unknown>>(
  before: T | null | undefined,
  after: T | null | undefined,
  keys?: (keyof T)[],
): { before: Partial<T>; after: Partial<T> } | null {
  if (!before && !after) return null;
  const b: Partial<T> = {};
  const a: Partial<T> = {};
  const allKeys =
    keys ??
    (Array.from(
      new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]),
    ) as (keyof T)[]);
  let changed = false;
  for (const k of allKeys) {
    const bv = before?.[k];
    const av = after?.[k];
    if (JSON.stringify(bv) !== JSON.stringify(av)) {
      b[k] = bv as T[keyof T];
      a[k] = av as T[keyof T];
      changed = true;
    }
  }
  if (!changed) return null;
  return { before: b, after: a };
}
