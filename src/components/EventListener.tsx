"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";

/**
 * Subscribes to the workspace's SSE event stream and triggers `router.refresh()`
 * when other users mutate data. No-op in background tabs.
 */
export function EventListener({ basePath = "" }: { basePath?: string }) {
  const router = useRouter();
  const pushToast = useStore((s) => s.pushToast);
  const lastRefreshRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") return;
    const url = `${basePath}/api/events`;
    let es: EventSource | null = null;
    let closed = false;

    function connect() {
      if (closed) return;
      es = new EventSource(url, { withCredentials: true });
      es.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data) as { type: string; actorUserId?: string };
          if (data.type === "hello" || data.type === "heartbeat") return;
          // Throttle: at most once per 500ms
          const now = Date.now();
          if (now - lastRefreshRef.current < 500) return;
          lastRefreshRef.current = now;
          router.refresh();
        } catch {}
      };
      es.onerror = () => {
        es?.close();
        es = null;
        // Reconnect after 3s
        if (!closed) setTimeout(connect, 3000);
      };
    }

    connect();
    return () => {
      closed = true;
      es?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basePath]);

  return null;
}
