import test from "node:test"
import assert from "node:assert/strict"
import { available, transition, publicShelf, canRemove, clean } from "../convex/rules.ts"

const today = "2026-12-18"
const booking = { start: today, end: "2026-12-21" }
test("date ranges are inclusive, real calendar days and never past", () => {
  for (const d of ["2026-12-17", "2027-02-30", "2027-13-12", "2026-1-1"])
    assert.throws(() => available({ start: d, end: d }, [], today))
  assert.throws(() => available({ start: booking.end, end: today }, [], today))
  assert.throws(() => available({ start: booking.end, end: "2026-12-22" }, [booking], today))
  available({ start: "2026-12-22", end: "2026-12-22" }, [booking], today)
  assert.throws(() => available(booking, [{ start: "2026-12-15", end: "2026-12-16" }], today))
})
test("public view projects just name and category, hides active and overdue loans", () => {
  const item = {
    name: "Hoe",
    category: "Garden",
    id: "secret",
    owner: "private",
    description: "hidden",
    reserved: [],
  }
  const hidden = { ...item, reserved: [booking] }
  assert.deepEqual(publicShelf([item, hidden], today), [{ name: "Hoe", category: "Garden" }])
  assert.deepEqual(publicShelf([hidden], "2026-12-22"), [])
  assert.equal(publicShelf([hidden], "2026-12-17").length, 1)
})
test("lenders decide and confirm return, borrowers cancel only their own pending requests", () => {
  transition("pending", "approved", true, false)
  transition("approved", "returned", true, false)
  transition("pending", "cancelled", false, true)
  for (const [from, to] of [
    ["pending", "approved"],
    ["pending", "declined"],
    ["approved", "returned"],
    ["returned", "approved"],
  ]) {
    assert.throws(() => transition(from, to, false, true))
    assert.throws(() => transition(from, to, false, false))
  }
  assert.throws(() => transition("approved", "cancelled", false, true))
  assert.throws(() => transition("returned", "approved", true, false))
})
test("non-owners cannot remove listings, moderators can unlist active tools", () => {
  assert.throws(() => canRemove(false, false, false))
  assert.throws(() => canRemove(true, false, true))
  canRemove(false, true, true)
})
test("invalid categories, empty names and oversized descriptions are rejected", () => {
  const valid = {
    name: "  Drill ",
    category: "Power tools",
    condition: "Good",
    description: "With case",
  }
  assert.equal(clean(valid).name, "Drill")
  for (const patch of [{ category: "bad" }, { name: "  " }, { description: "x".repeat(241) }])
    assert.throws(() => clean({ ...valid, ...patch }))
})
