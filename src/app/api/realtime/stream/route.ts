import { getRedisTopicVersion, subscribeRealtimeEvents } from "@/lib/realtime/events";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ topic: "connected" })}\n\n`));

      let lastMarketTs = (await getRedisTopicVersion("marketplace")) ?? 0;

      const unsubscribe = subscribeRealtimeEvents((event) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          // Stream closed
        }
      });

      // Cross-instance Upstash Redis check every 2s so serverless updates propagate instantly
      const redisPoll = setInterval(async () => {
        try {
          const current = await getRedisTopicVersion("marketplace");
          if (current && current > lastMarketTs) {
            lastMarketTs = current;
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ topic: "marketplace", timestamp: current })}\n\n`
              )
            );
          }
        } catch {
          // ignore
        }
      }, 2000);

      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          clearInterval(keepAlive);
        }
      }, 25000);

      req.signal.addEventListener("abort", () => {
        clearInterval(keepAlive);
        clearInterval(redisPoll);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
