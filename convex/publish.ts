"use node"
import { internalAction } from "./_generated/server"
import { internal } from "./_generated/api"
import { v } from "convex/values"
import { sign } from "./signing"

export const publish = internalAction({
  args: { event: v.id("events"), attempt: v.number() },
  handler: async (ctx, { event, attempt }): Promise<void> => {
    try {
      const body = JSON.stringify({ route: "event", time: Date.now(), id: event })
      const signature = await sign(process.env.EVENT_KEY!, body)
      const response = await fetch(process.env.N8N_WEBHOOK_URL!, {
        method: "POST",
        redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, signature }),
        signal: AbortSignal.timeout(25000),
      })
      if (!response.ok || (await response.json()).ok !== true)
        throw Error("Delivery not acknowledged")
    } catch {
      if (attempt < 3)
        await ctx.scheduler.runAfter(5000 * 4 ** attempt, internal.publish.publish, {
          event,
          attempt: attempt + 1,
        })
      else {
        console.error("Notification delivery exhausted retries", event)
        await ctx.runMutation(internal.automation.failed, { event })
      }
    }
  },
})
