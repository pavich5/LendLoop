import { httpRouter } from "convex/server"
import { httpAction } from "./_generated/server"
import { internal } from "./_generated/api"
import { verify } from "./signing"
const router = httpRouter()
for (const route of ["due", "notify", "remind"] as const) {
  router.route({
    path: "/automation/" + route,
    method: "POST",
    handler: httpAction(async (ctx, req): Promise<Response> => {
      const raw = await req.text()
      const id = await verify(
        process.env.CALLBACK_KEY!,
        raw,
        req.headers.get("x-loop-signature") ?? "",
        route,
      )
      if (id === null) return new Response("Unauthorized", { status: 401 })
      if (route === "due") {
        const ids: string[] = await ctx.runQuery(internal.automation.due, {})
        return Response.json({ ids })
      }
      await ctx.runMutation(internal.automation.deliver, { route, id })
      return Response.json({ ok: true })
    }),
  })
}
export default router
