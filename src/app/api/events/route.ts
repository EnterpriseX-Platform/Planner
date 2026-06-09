import { requireWorkspace } from "@/lib/workspace";
import { subscribe } from "@/lib/events";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events endpoint. Streams workspace events to the client.
// Client hooks up with EventSource and calls router.refresh() on message.
export async function GET() {
  const ws = await requireWorkspace();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`),
          );
        } catch {}
      };
      // Initial hello
      send({ type: "hello", ts: Date.now() });
      const unsub = subscribe(ws.workspaceId, (ev) => send(ev));
      // Heartbeat every 25s to keep connection alive through proxies
      const heart = setInterval(() => send({ type: "heartbeat", ts: Date.now() }), 25_000);
      // Cleanup — triggered when client disconnects
      const abort = () => {
        clearInterval(heart);
        unsub();
        try { controller.close(); } catch {}
      };
      // Tie abort to the controller signal if available
      // (ReadableStream cancel is the standard place — this is belt & braces)
      (controller as unknown as { closed?: Promise<void> }).closed?.then(abort).catch(() => {});
    },
    cancel() {
      // No-op: unsub happens inside start via abort.
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
