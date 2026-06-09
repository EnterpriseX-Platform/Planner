// Minimal in-memory pub/sub for workspace events. Use for SSE push + client refresh.
// In a multi-node deploy swap this for Redis pub/sub.
type Listener = (event: { type: string; actorUserId?: string }) => void;

const listeners = new Map<string, Set<Listener>>();

export function subscribe(workspaceId: string, listener: Listener): () => void {
  if (!listeners.has(workspaceId)) listeners.set(workspaceId, new Set());
  listeners.get(workspaceId)!.add(listener);
  return () => {
    listeners.get(workspaceId)?.delete(listener);
  };
}

export function publish(workspaceId: string, event: { type: string; actorUserId?: string }) {
  listeners.get(workspaceId)?.forEach((l) => {
    try { l(event); } catch {}
  });
}
