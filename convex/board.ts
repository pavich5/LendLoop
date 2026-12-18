import { query, mutation, type QueryCtx, type MutationCtx } from "./_generated/server"
import type { Doc, Id } from "./_generated/dataModel"
import { internal } from "./_generated/api"
import { ConvexError, v } from "convex/values"
import { details, status } from "./schema"
import {
  clean,
  available,
  transition,
  canRemove,
  day,
  publicShelf,
  type BoardData,
  type Listing,
} from "./rules"

async function member(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) throw new ConvexError("Sign in to continue.")
  const user = identity.subject
  const admin = (process.env.ADMIN_CLERK_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .includes(user)
  return { user, admin }
}
async function reservations(ctx: QueryCtx, id: Id<"tools">) {
  const loans = await ctx.db
    .query("loans")
    .withIndex("by_tool", (q) => q.eq("tool", id).eq("status", "approved"))
    .collect()
  return loans.map(({ start, end }) => ({ start, end }))
}
async function listings(ctx: QueryCtx, user?: string): Promise<Listing[]> {
  const tools = await ctx.db
    .query("tools")
    .withIndex("visible", (q) => q.eq("removed", false))
    .order("desc")
    .collect()
  return Promise.all(
    tools.map(async (t) => ({
      name: t.name,
      category: t.category,
      description: t.description,
      condition: t.condition,
      id: t._id,
      mine: t.owner === user,
      trusted:
        !!user &&
        !!(await ctx.db
          .query("trusted")
          .withIndex("owner", (q) => q.eq("owner", t.owner))
          .unique()),
      reserved: await reservations(ctx, t._id),
    })),
  )
}
// A separate projection keeps even tool IDs and reservation dates off the public wire.
export const shelf = query({
  args: {},
  handler: async (ctx) => publicShelf(await listings(ctx), day()),
})
export const dashboard = query({
  args: {},
  handler: async (ctx): Promise<BoardData> => {
    const { user, admin } = await member(ctx)
    const loans = admin
      ? await ctx.db.query("loans").order("desc").collect()
      : [
          ...(await ctx.db
            .query("loans")
            .withIndex("by_owner", (q) => q.eq("owner", user))
            .collect()),
          ...(await ctx.db
            .query("loans")
            .withIndex("by_borrower", (q) => q.eq("borrower", user))
            .collect()),
        ].sort((a, b) => b._creationTime - a._creationTime)
    return {
      admin,
      tools: await listings(ctx, user),
      loans: await Promise.all(
        loans.map(async (l) => ({
          id: l._id,
          toolId: l.tool,
          name: (await ctx.db.get(l.tool))?.name ?? "Removed tool",
          status: l.status,
          start: l.start,
          end: l.end,
          incoming: l.owner === user,
          mine: l.borrower === user,
          activity: l.activity,
        })),
      ),
    }
  },
})
export const notifications = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await member(ctx)
    const notes = await ctx.db
      .query("inbox")
      .withIndex("recipient", (q) => q.eq("recipient", user))
      .order("desc")
      .take(15)
    return notes.map((n) => ({ id: n._id, message: n.message }))
  },
})
async function enqueue(ctx: MutationCtx, loan: Id<"loans">, state: Doc<"loans">["status"]) {
  const event = await ctx.db.insert("events", { loan, state, delivered: false, failed: false })
  await ctx.scheduler.runAfter(0, internal.publish.publish, { event, attempt: 0 })
}
async function change(ctx: MutationCtx, loan: Doc<"loans">, state: Doc<"loans">["status"]) {
  await ctx.db.patch(loan._id, { status: state, activity: "Notification queued" })
  await enqueue(ctx, loan._id, state)
}
const request = v.object({
  kind: v.literal("request"),
  id: v.id("tools"),
  period: v.object({ start: v.string(), end: v.string() }),
})
const save = v.object({
  kind: v.literal("save"),
  id: v.optional(v.id("tools")),
  details: v.object(details),
})
const decide = v.object({ kind: v.literal("decide"), id: v.id("loans"), status })
const manage = v.object({
  kind: v.union(v.literal("trust"), v.literal("remove")),
  id: v.id("tools"),
})
function rule<T>(fn: () => T): T {
  try {
    return fn()
  } catch (e) {
    throw new ConvexError(e instanceof Error ? e.message : "Invalid request.")
  }
}
function requireRule(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new ConvexError(reason)
}
export const apply = mutation({
  args: { command: v.union(request, save, decide, manage) },
  handler: async (ctx, { command: c }): Promise<void> => {
    const { user, admin } = await member(ctx)
    if (c.kind === "save" && !c.id) {
      await ctx.db.insert("tools", {
        ...rule(() => clean(c.details)),
        owner: user,
        removed: false,
      })
      return
    }
    if (c.kind === "decide") {
      const loan = await ctx.db.get(c.id)
      requireRule(loan, "Request not found.")
      rule(() => transition(loan.status, c.status, loan.owner === user, loan.borrower === user))
      if (c.status === "approved") {
        const tool = await ctx.db.get(loan.tool)
        requireRule(tool && !tool.removed, "This listing was removed.")
        // Read in the same transaction as approval so competing approvals conflict and retry.
        const reserved = await reservations(ctx, loan.tool)
        rule(() => available(loan, reserved, day()))
      }
      await change(ctx, loan, c.status)
      return
    }
    requireRule(c.id, "Missing tool.")
    const tool = await ctx.db.get(c.id)
    requireRule(tool && !tool.removed, "Listing unavailable.")
    const owner = tool.owner === user
    if (c.kind === "save") {
      requireRule(owner, "Only the lender may edit this listing.")
      await ctx.db.patch(
        tool._id,
        rule(() => clean(c.details)),
      )
    } else if (c.kind === "trust") {
      requireRule(admin, "Admin access required.")
      const current = await ctx.db
        .query("trusted")
        .withIndex("owner", (q) => q.eq("owner", tool.owner))
        .unique()
      if (!current) await ctx.db.insert("trusted", { owner: tool.owner })
    } else if (c.kind === "remove") {
      const open = await ctx.db
        .query("loans")
        .withIndex("by_tool", (q) => q.eq("tool", tool._id))
        .collect()
      const pending = open.filter((l) => l.status === "pending")
      rule(() =>
        canRemove(owner, admin, pending.length > 0 || open.some((l) => l.status === "approved")),
      )
      // Moderation hides the listing, preserving existing checkouts until return.
      await ctx.db.patch(tool._id, { removed: true })
      for (const l of pending) await change(ctx, l, "declined")
    } else if (c.kind === "request") {
      requireRule(!owner, "You already own this tool.")
      const reserved = await reservations(ctx, tool._id)
      rule(() => available(c.period, reserved, day()))
      const pending = await ctx.db
        .query("loans")
        .withIndex("by_tool", (q) => q.eq("tool", tool._id).eq("status", "pending"))
        .collect()
      requireRule(
        !pending.some((l) => l.borrower === user),
        "You already have a pending request for this tool.",
      )
      const id = await ctx.db.insert("loans", {
        tool: tool._id,
        owner: tool.owner,
        borrower: user,
        ...c.period,
        status: "pending",
        activity: "Notification queued",
      })
      await enqueue(ctx, id, "pending")
    }
  },
})
