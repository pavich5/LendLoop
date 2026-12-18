import { internalMutation, internalQuery } from "./_generated/server"

import { v } from "convex/values"

import { day } from "./rules"
export const failed = internalMutation({
  args: { event: v.id("events") },
  handler: async (ctx, { event }) => {
    const e = await ctx.db.get(event)
    if (!e || e.delivered) return
    await ctx.db.patch(event, { failed: true })
    const loan = await ctx.db.get(e.loan)
    if (loan?.status === e.state) await ctx.db.patch(e.loan, { activity: "Notification failed" })
  },
})
export const due = internalQuery({
  args: {},
  handler: async (ctx): Promise<string[]> => {
    const today = day()
    const overdue = await ctx.db
      .query("loans")
      .withIndex("due", (q) => q.eq("status", "approved").lt("end", today))
      .collect()
    return overdue.filter((l) => l.lastReminder !== today).map((l) => l._id)
  },
})
// The inbox is the notification transport. Commit delivery and receipt together.
export const deliver = internalMutation({
  args: { route: v.union(v.literal("notify"), v.literal("remind")), id: v.string() },
  handler: async (ctx, { route, id }): Promise<void> => {
    const today = day()
    if (route === "notify") {
      const eventId = ctx.db.normalizeId("events", id)
      if (!eventId) throw Error("Invalid event")
      const event = await ctx.db.get(eventId)
      if (!event) throw Error("Missing event")
      if (event.delivered) return
      const loan = await ctx.db.get(event.loan)
      if (!loan) throw Error("Missing loan")
      const tool = await ctx.db.get(loan.tool)
      const recipient = ["pending", "cancelled"].includes(event.state)
        ? loan.owner
        : loan.borrower
      await ctx.db.insert("inbox", {
        loan: loan._id,
        key: id,
        recipient,
        message:
          (tool?.name ?? "Tool") +
          " · " +
          loan.start +
          " · " +
          (event.state === "pending" ? "New borrow request" : event.state),
      })
      await ctx.db.patch(event._id, { delivered: true, failed: false })
      if (loan.status === event.state)
        await ctx.db.patch(loan._id, { activity: "Notification delivered · " + today })
      return
    }
    const loanId = ctx.db.normalizeId("loans", id)
    if (!loanId) throw Error("Invalid loan")
    const loan = await ctx.db.get(loanId)
    if (!loan || loan.status !== "approved" || loan.end >= today || loan.lastReminder === today)
      return
    const tool = await ctx.db.get(loan.tool)
    await ctx.db.insert("inbox", {
      loan: loanId,
      key: id + "-" + today,
      recipient: loan.borrower,
      message: "Please return " + (tool?.name ?? "your loan") + ". It was due " + loan.end + ".",
    })
    await ctx.db.patch(loanId, { lastReminder: today, activity: "Reminder delivered · " + today })
  },
})
