import { test, expect, vi, afterEach } from "vitest"
import { convexTest } from "convex-test"
import schema from "../convex/schema"
import { api, internal } from "../convex/_generated/api"

const modules = import.meta.glob("../convex/**/*.ts")
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})
test("Convex enforces isolation, booking rules and idempotent delivery", async () => {
  vi.useFakeTimers()
  vi.stubEnv("ADMIN_CLERK_IDS", "moderator")
  const t = convexTest(schema, modules)
  const [owner, borrower, other, admin] = ["lender", "borrower", "neighbor", "moderator"].map(
    (subject) => t.withIdentity({ subject }),
  )
  const apply = (actor, command) => actor.mutation(api.board.apply, { command })
  const read = (actor) => actor.query(api.board.dashboard, {})
  const details = {
    name: "Impact driver",
    condition: "Good",
    description: "Includes charger",
    category: "Power tools",
  }
  await expect(read(t)).rejects.toThrow()
  await apply(owner, { kind: "save", details })
  const id = (await read(owner)).tools[0].id
  expect(await t.query(api.board.shelf, {})).toEqual([
    { name: details.name, category: details.category },
  ])
  await expect(apply(other, { kind: "save", details, id })).rejects.toThrow()
  await expect(apply(other, { kind: "trust", id })).rejects.toThrow()
  await expect(apply(other, { kind: "remove", id })).rejects.toThrow()
  await apply(admin, { kind: "trust", id })
  expect((await read(other)).tools[0].trusted).toBe(true)
  const today = new Date().toISOString().slice(0, 10)
  const request = { kind: "request", id, period: { start: today, end: today } }
  await expect(apply(owner, request)).rejects.toThrow()
  await apply(borrower, request)
  expect((await read(other)).loans).toHaveLength(0)
  const loan = (await read(borrower)).loans[0].id
  const event = await t.run(async (ctx) => (await ctx.db.query("events").first())._id)
  for (let i = 0; i < 2; i++)
    await t.mutation(internal.automation.deliver, { route: "notify", id: event })
  expect(await owner.query(api.board.notifications, {})).toHaveLength(1)
  await apply(other, request)
  const decision = { kind: "decide", id: loan, status: "approved" }
  await expect(apply(borrower, decision)).rejects.toThrow()
  await apply(owner, decision)
  await expect(
    apply(owner, { ...decision, id: (await read(other)).loans[0].id }),
  ).rejects.toThrow()
  expect(await t.query(api.board.shelf, {})).toEqual([])
  vi.setSystemTime(Date.now() + 86400000)
  expect(await t.query(internal.automation.due, {})).toEqual([loan])
  const remind = () => t.mutation(internal.automation.deliver, { route: "remind", id: loan })
  await remind()
  await remind()
  expect(await borrower.query(api.board.notifications, {})).toHaveLength(1)
  expect(await t.query(internal.automation.due, {})).toEqual([])
  await apply(admin, { kind: "remove", id })
  expect((await read(admin)).tools).toEqual([])
  expect((await read(other)).loans[0].status).toEqual("declined")
  await apply(owner, { ...decision, status: "returned" })
  vi.setSystemTime(Date.now() + 86400000)
  await remind()
  expect(await borrower.query(api.board.notifications, {})).toHaveLength(1)
})
