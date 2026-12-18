import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"
export const details = {
  name: v.string(),
  category: v.string(),
  condition: v.string(),
  description: v.string(),
}
export const status = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("returned"),
  v.literal("declined"),
  v.literal("cancelled"),
)
export default defineSchema({
  tools: defineTable({ ...details, owner: v.string(), removed: v.boolean() }).index("visible", [
    "removed",
  ]),
  trusted: defineTable({ owner: v.string() }).index("owner", ["owner"]),
  loans: defineTable({
    tool: v.id("tools"),
    borrower: v.string(),
    owner: v.string(),
    start: v.string(),
    end: v.string(),
    status,
    activity: v.string(),
    lastReminder: v.optional(v.string()),
  })
    .index("by_tool", ["tool", "status"])
    .index("by_owner", ["owner"])
    .index("by_borrower", ["borrower"])
    .index("due", ["status", "end"]),
  events: defineTable({
    loan: v.id("loans"),
    state: status,
    delivered: v.boolean(),
    failed: v.boolean(),
  }),
  inbox: defineTable({
    key: v.string(),
    recipient: v.string(),
    loan: v.id("loans"),
    message: v.string(),
  })
    .index("unique_key", ["key"])
    .index("recipient", ["recipient"]),
})
