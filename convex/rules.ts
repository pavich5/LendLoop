export const categories = [
  "Power tools",
  "Garden",
  "Kitchen",
  "Camping",
  "Hand tools",
  "Other",
] as const
export const conditions = ["Like new", "Good", "Well used"] as const
export type Details = { name: string; category: string; condition: string; description: string }
export type Period = { start: string; end: string }
export type Status = "pending" | "approved" | "declined" | "returned" | "cancelled"
export type Loan = Period & {
  id: string
  toolId: string
  name: string
  status: Status
  incoming: boolean
  mine: boolean
  activity: string
}
export type Listing = Details & {
  id: string
  mine: boolean
  trusted: boolean
  reserved: Period[]
}
export type BoardData = { admin: boolean; tools: Listing[]; loans: Loan[] }
export type Command =
  | { kind: "save"; id?: string; details: Details }
  | { kind: "remove" | "trust"; id: string }
  | { kind: "request"; id: string; period: Period }
  | { kind: "decide"; id: string; status: Status }
export const day = (time = Date.now()) => new Date(time).toISOString().slice(0, 10)
export function check(ok: unknown, why: string): asserts ok {
  if (!ok) throw new Error(why)
}
export function clean(input: Details): Details {
  const name = input.name.trim(),
    description = input.description.trim()
  check(
    name.length > 0 && name.length <= 60 && description.length > 0 && description.length <= 240,
    "Enter a name and short description.",
  )
  check(
    categories.some((c) => c === input.category) && conditions.some((c) => c === input.condition),
    "Choose a valid category and condition.",
  )
  return { ...input, name, description }
}
export function available(period: Period, reserved: Period[], today: string) {
  for (const d of [period.start, period.end])
    check(
      /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && day(Date.parse(d)) === d,
      "Choose valid dates.",
    )
  check(
    period.start >= today && period.end >= period.start,
    "Choose a date range starting today or later.",
  )
  check(
    !reserved.some((r) => r.end < today || (period.start <= r.end && r.start <= period.end)),
    "This tool is on loan for those dates or overdue.",
  )
}
export function transition(from: Status, to: Status, owner: boolean, borrower: boolean) {
  const lenderDecision =
    owner &&
    ((from === "pending" && (to === "approved" || to === "declined")) ||
      (from === "approved" && to === "returned"))
  check(
    lenderDecision || (borrower && from === "pending" && to === "cancelled"),
    "This action is unavailable.",
  )
}
export function canRemove(owner: boolean, admin: boolean, active: boolean) {
  check(owner || admin, "Only the owner or an admin may remove a tool.")
  check(admin || !active, "Resolve outstanding requests and loans before removing this tool.")
}
export function publicShelf(tools: Listing[], today: string) {
  return tools
    .filter((t) => !t.reserved.some((r) => r.start <= today))
    .map(({ name, category }) => ({ name, category }))
}
