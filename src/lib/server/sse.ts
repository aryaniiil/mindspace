import type { StreamEvent } from "@/lib/types";

const encoder = new TextEncoder();

export function createEventStream(
  run: (send: (event: StreamEvent) => void, signal: AbortSignal) => Promise<void>,
) {
  const abort = new AbortController();

  return new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const send = (event: StreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`));
        } catch {
          closed = true;
        }
      };
      void run(send, abort.signal)
        .catch((error) => {
          send({ type: "error", message: error instanceof Error ? error.message : "Something went wrong." });
        })
        .finally(() => {
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Client disconnected.
            }
          }
        });
    },
    cancel() {
      abort.abort();
    },
  });
}

export function eventStreamResponse(stream: ReadableStream<Uint8Array>) {
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
