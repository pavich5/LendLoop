import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { randomBytes } from "node:crypto"
import { sign, verify } from "../convex/signing.ts"
const env = {
  EVENT_KEY: randomBytes(32).toString("hex"),
  CALLBACK_KEY: randomBytes(32).toString("hex"),
}
function run(file, name, input) {
  const flow = JSON.parse(
    readFileSync(new URL("../n8n/" + file + ".json", import.meta.url), "utf8"),
  )
  const node = flow.nodes.find((n) => n.name === name)
  // Run the exact exported Code node with the inputs n8n supplies.
  return new Function("require", "$env", "$input", node.parameters.jsCode)(
    createRequire(import.meta.url),
    env,
    { first: () => ({ json: input }) },
  ).map((i) => i.json)
}
const event = async (time = Date.now()) => {
  const body = JSON.stringify({ route: "event", id: "ev1", time })
  return { body, signature: await sign(env.EVENT_KEY, body) }
}
test("Convex outbound HMAC verifies in n8n; the callback is signed independently", async () => {
  const [result] = run("requests", "Authenticate event", { body: await event() })
  assert.equal(await verify(env.CALLBACK_KEY, result.body, result.signature, "notify"), "ev1")
  assert.equal(await verify(env.EVENT_KEY, result.body, result.signature, "notify"), null)
  assert.equal(await verify(env.CALLBACK_KEY, result.body, result.signature, "remind"), null)
})
test("modified and stale events fail before callback", async () => {
  const envelope = await event()
  envelope.body = envelope.body.replace("ev1", "ev2")
  assert.throws(() => run("requests", "Authenticate event", { body: envelope }))
  const stale = await event(Date.now() - 301000)
  assert.throws(() => run("requests", "Authenticate event", { body: stale }))
})
test("daily query and one signed callback per loan, empty queue delivers nothing", async () => {
  const [query] = run("overdue", "Sign overdue query", {})
  assert.equal(await verify(env.CALLBACK_KEY, query.body, query.signature, "due"), "")
  const ids = ["l1", "l2"]
  const reminders = run("overdue", "Prepare each reminder", { ids })
  assert.deepEqual(
    await Promise.all(
      reminders.map((r) => verify(env.CALLBACK_KEY, r.body, r.signature, "remind")),
    ),
    ids,
  )
  assert.equal(run("overdue", "Prepare each reminder", { ids: [] }).length, 0)
  const { body, signature } = reminders[0]
  assert.equal(
    await verify(env.CALLBACK_KEY, body, signature, "remind", Date.now() + 301000),
    null,
  )
  assert.equal(await verify(env.CALLBACK_KEY, body + " ", signature, "remind"), null)
})
