import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { JSDOM } from "jsdom"

const html = readFileSync("LendLoop-Preview.html", "utf8")

async function preview(t) {
  const { window: w } = new JSDOM(html, {
    runScripts: "dangerously",
    url: "http://localhost",
    pretendToBeVisual: true,
    beforeParse(w) {
      w.structuredClone = structuredClone
      w.scrollTo = () => {}
      w.HTMLElement.prototype.scrollIntoView = () => {}
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true
      }
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false
      }
    },
  })
  t.after(() => w.close())
  const doc = w.document
  const settle = async () => {
    await new Promise((resolve) =>
      w.requestAnimationFrame(() => w.requestAnimationFrame(resolve)),
    )
  }
  const dialog = () => {
    const modal = doc.querySelector("dialog[open]")
    assert.ok(modal, "Expected an open dialog")
    return modal
  }
  const button = (label, root = doc) =>
    [...root.querySelectorAll("button")].find((b) => {
      const text = b.textContent
        .trim()
        .replace(/\s*\(?\d+\)?$/, "")
        .trim()
      return text === label || b.getAttribute("aria-label") === label
    })
  const click = async (label, root) => {
    const control = button(label, root)
    assert.ok(control, "Missing button: " + label)
    assert.ok(!control.disabled, "Disabled button: " + label)
    control.click()
    await settle()
  }
  const as = async (name) => {
    await click("Switch preview account")
    const person = doc.querySelector('[data-person="' + name + '"]')
    assert.ok(person, "Missing preview account: " + name)
    person.click()
    await settle()
  }
  const row = (label) =>
    [...doc.querySelectorAll("article")].find((a) => a.textContent.includes(label))
  const input = async (element, text) => {
    // Simulate a browser edit without bypassing React's onChange handler.
    const prototype = Object.getPrototypeOf(element)
    Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, text)
    element.dispatchEvent(new w.Event("input", { bubbles: true }))
    await settle()
  }
  await settle()
  return { doc, dialog, settle, button, click, as, row, input }
}

test("search narrows the catalog, saved tools stay accessible and guests see only public data", async (t) => {
  const { doc, input, settle, click, button, as, row } = await preview(t)
  assert.ok(row("Cordless drill"))
  assert.ok(row("Pasta roller"))
  const search = doc.querySelector('input[type="search"]')
  assert.ok(search, "Missing tool search")
  await input(search, "pasta")
  search.form?.requestSubmit()
  await settle()
  assert.ok(row("Pasta roller"))
  assert.ok(!row("Cordless drill"))
  await click("Save Pasta roller")
  await click("Saved")
  assert.ok(row("Pasta roller"))
  assert.ok(!row("Cordless drill"))
  await as("Guest")
  assert.ok(row("Cordless drill"))
  assert.ok(!row("Bypass pruners"), "Overdue items must not appear on the public shelf")
  assert.ok(!button("List a tool"))
  assert.doesNotMatch(
    doc.querySelector("main").textContent,
    /Two batteries|Hand crank|Trusted Lender/i,
  )
  await click("Sign in to lend or borrow")
  assert.ok(button("List a tool"))
})

test("a lender approves and confirms a return while the borrower receives an inbox update", async (t) => {
  const { click, as, row, button, dialog, settle } = await preview(t)
  assert.ok(!button("All loans"))
  await click("Requests")
  await click("Incoming requests")
  await click("Approve", row("Cordless drill"))
  assert.match(row("Cordless drill").textContent, /approved/i)

  await as("Eli")
  await click("Requests")
  await click("My requests")
  assert.match(row("Cordless drill").textContent, /approved/i)
  assert.ok(!button("Mark returned", row("Cordless drill")))
  await click("Inbox")
  assert.match(dialog().textContent, /approved/i)
  dialog().querySelector(".close").click()
  await settle()

  await as("Mira")
  await click("Requests")
  await click("Incoming requests")
  await click("Mark returned", row("Cordless drill"))
  assert.match(row("Cordless drill").textContent, /returned/i)
})

test("admin can trust a lender across listings and view loans between other members", async (t) => {
  const { as, click, dialog, row, doc, settle } = await preview(t)
  await as("Noah")
  await click("View Pasta roller")
  await click("Trust lender", dialog())
  await click("Trust lender", dialog())
  if (doc.querySelector("dialog[open]")) {
    dialog().querySelector(".close").click()
    await settle()
  }
  await click("View Bypass pruners")
  assert.match(dialog().textContent, /trusted lender/i)
  dialog().querySelector(".close").click()
  await settle()
  await click("All loans")
  assert.ok(row("Cordless drill"))
})

test("a new listing accepts a same-day calendar request which its owner can decline", async (t) => {
  const { input, click, as, dialog, row, settle } = await preview(t)
  await as("Eli")
  await click("List a tool")
  const form = dialog().querySelector("form")
  await input(form.elements.namedItem("name"), "Hand saw")
  await input(form.elements.namedItem("description"), "Wood saw")
  await click("Save listing", dialog())
  await click("My listings")
  assert.ok(row("Hand saw"))

  await as("Mira")
  await click("View Hand saw")
  await click("Request dates", dialog())
  const today = new Date().toISOString().slice(0, 10)
  const date = () => dialog().querySelector('button[data-date="' + today + '"]')
  assert.ok(date(), "The current UTC day should be selectable")
  date().click()
  await settle()
  date().click()
  await settle()
  await click("Send request", dialog())

  await as("Eli")
  await click("Requests")
  await click("Incoming requests")
  assert.ok(row("Hand saw"))
  await click("Decline", row("Hand saw"))
  assert.match(row("Hand saw").textContent, /declined/i)
})
test("category and availability filters combine, clear and recover from empty results", async (t) => {
  const { click, doc, dialog, row, settle } = await preview(t)
  await click("Garden")
  assert.ok(row("Bypass pruners"))
  assert.ok(!row("Cordless drill"))
  await click("Filters")
  dialog().querySelector("input[type=checkbox]").click()
  await settle()
  await click("Apply filters")
  assert.ok(!row("Bypass pruners"))
  assert.ok(row("Electric lawn mower"))
  await click("Clear all")
  assert.ok(row("Cordless drill"))
  assert.ok(!doc.querySelector("dialog[open]"))
})
test("a lender can edit a listing and remove an unreserved tool", async (t) => {
  const { click, dialog, input, row } = await preview(t)
  await click("My listings")
  await click("View Pressure washer")
  await click("Edit")
  await input(dialog().querySelector('input[name="name"]'), "Compact pressure washer")
  await click("Save listing")
  assert.ok(row("Compact pressure washer"))
  await click("View Compact pressure washer")
  await click("Remove")
  await click("Remove listing")
  await click("Browse tools")
  assert.ok(!row("Compact pressure washer"))
})
