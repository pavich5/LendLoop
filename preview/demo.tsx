import { createRoot } from "react-dom/client"
import { useState } from "react"
import { Account } from "./Account"
import { Board } from "../app/Board"
import { Public } from "../app/Public"
import {
  day,
  available,
  transition,
  canRemove,
  clean,
  check,
  publicShelf,
  type Command,
  type Details,
  type Status,
  type Period,
} from "../convex/rules"
type Item = Details & { owner: string; id: string; removed?: boolean }
type Request = Period & {
  id: string
  toolId: string
  borrower: string
  status: Status
  activity: string
}
type State = {
  items: Item[]
  requests: Request[]
  trusted: string[]
  notes: { id: string; recipient: string; message: string }[]
}
const offset = (n: number) => day(Date.now() + n * 86400000)
function seed(): State {
  const items = [
    ["Cordless drill", "Power tools", "Two batteries, charger and a set of driver bits.", "Mira"],
    ["Bypass pruners", "Garden", "Freshly sharpened. Best for branches under 2 cm.", "Eli"],
    ["Four-person tent", "Camping", "Includes the flysheet, stakes and a ground tarp.", "Eli"],
    [
      "Electric lawn mower",
      "Garden",
      "Lightweight electric mower with a grass catcher and folding handle.",
      "Noah",
    ],
    [
      "Stand mixer",
      "Kitchen",
      "With a stainless steel bowl, whisk, flat beater and dough hook.",
      "Eli",
    ],
    ["Circular saw", "Power tools", "Includes a guide rail and a fresh blade for wood.", "Noah"],
    ["Pressure washer", "Power tools", "Includes a 6 m hose and a spray lance.", "Mira"],
    ["Pasta roller", "Kitchen", "Hand crank, table clamp and two cutters.", "Eli"],
    ["Socket set", "Hand tools", "Metric sockets from 8 to 19 mm.", "Noah"],
  ].map(([name, category, description, owner], i) => ({
    id: String(i),
    name,
    category,
    description,
    owner,
    condition: [
      "Like new",
      "Good",
      "Good",
      "Like new",
      "Good",
      "Good",
      "Like new",
      "Well used",
      "Good",
    ][i],
  }))
  return {
    items: [...items.slice(0, 1), ...items.slice(2, 6), items[8], items[1], items[6], items[7]],
    requests: [
      {
        id: "c",
        toolId: "5",
        borrower: "Eli",
        start: offset(-2),
        end: offset(3),
        status: "approved",
        activity: "Notification delivered",
      },
      {
        id: "d",
        toolId: "2",
        borrower: "Noah",
        start: offset(5),
        end: offset(8),
        status: "approved",
        activity: "Notification delivered",
      },
      {
        id: "a",
        toolId: "0",
        borrower: "Eli",
        start: offset(1),
        end: offset(3),
        status: "pending",
        activity: "Notification delivered",
      },
      {
        id: "b",
        toolId: "1",
        borrower: "Mira",
        start: offset(-5),
        end: offset(-1),
        status: "approved",
        activity: "Reminder delivered · " + day(),
      },
    ],
    trusted: ["Mira"],
    notes: [
      {
        id: "1",
        recipient: "Mira",
        message: "Please return Bypass pruners. It was due " + offset(-1) + ".",
      },
      { id: "2", recipient: "Mira", message: "New request for Cordless drill" },
    ],
  }
}
function Demo() {
  const [version, resetKey] = useState(0)
  const [s, set] = useState(seed),
    [user, login] = useState("Mira")
  const admin = user === "Noah"
  const listings = s.items
    .filter((t) => !t.removed)
    .map((t) => ({
      ...t,
      mine: t.owner === user,
      trusted: s.trusted.includes(t.owner),
      reserved: s.requests.filter((l) => l.toolId === t.id && l.status === "approved"),
    }))
  const find = (id: string) => s.items.find((t) => t.id === id)!
  const loans = s.requests
    .map((l) => ({
      ...l,
      incoming: find(l.toolId).owner === user,
      mine: l.borrower === user,
      name: find(l.toolId).name,
    }))
    .filter((l) => admin || l.mine || l.incoming)
  async function run(c: Command) {
    const next = structuredClone(s)
    const uid = () => crypto.randomUUID()
    function notify(r: Request) {
      r.activity = "Notification delivered · " + day()
      const tool = find(r.toolId)
      next.notes.unshift({
        id: uid(),
        recipient: ["pending", "cancelled"].includes(r.status) ? tool.owner : r.borrower,
        message: tool.name + " · " + r.status,
      })
    }
    if (c.kind === "decide") {
      const r = next.requests.find((l) => l.id === c.id)!
      transition(r.status, c.status, find(r.toolId).owner === user, r.borrower === user)
      if (c.status === "approved")
        available(r, listings.find((t) => t.id === r.toolId)!.reserved, day())
      r.status = c.status
      notify(r)
    } else if (c.kind === "save" && !c.id) {
      next.items.unshift({ ...clean(c.details), id: uid(), owner: user })
    } else {
      const t = next.items.find((i) => i.id === c.id && !i.removed)
      check(t, "Listing unavailable.")
      if (c.kind === "save") {
        check(t.owner === user, "Only the owner may edit.")
        Object.assign(t, clean(c.details))
      }
      if (c.kind === "trust") {
        check(admin, "Admin access required.")
        next.trusted.push(t.owner)
      }
      if (c.kind === "remove") {
        const active = next.requests.filter(
          (l) => l.toolId === t.id && ["pending", "approved"].includes(l.status),
        )
        canRemove(t.owner === user, admin, active.length > 0)
        t.removed = true
        for (const r of active)
          if (r.status === "pending") {
            r.status = "declined"
            notify(r)
          }
      }
      if (c.kind === "request") {
        check(t.owner !== user, "You own this tool.")
        available(c.period, listings.find((i) => i.id === t.id)!.reserved, day())
        check(
          !loans.some((l) => l.mine && l.toolId === t.id && l.status === "pending"),
          "You already have a pending request for this tool.",
        )
        const r: Request = {
          id: uid(),
          toolId: t.id,
          borrower: user,
          ...c.period,
          status: "pending",
          activity: "",
        }
        next.requests.unshift(r)
        notify(r)
      }
    }
    set(next)
  }
  const account = (
    <Account
      user={user}
      login={login}
      reset={() => {
        try {
          for (const member of ["Mira", "Eli", "Noah"]) {
            const key = "lendloop:bookmarks:demo:" + member
            localStorage.removeItem(key)
            localStorage.removeItem(key + ":inbox")
          }
        } catch {
          /* Local storage can be blocked in a sandboxed preview. */
        }
        set(seed())
        login("Mira")
        resetKey((k) => k + 1)
      }}
    />
  )
  return user === "Guest" ? (
    <Public
      tools={publicShelf(listings, day())}
      account={account}
      signIn={<button onClick={() => login("Mira")}>Sign in to lend or borrow</button>}
    />
  ) : (
    <Board
      key={user + version}
      scope={"demo:" + user}
      data={{ admin, tools: listings, loans }}
      notes={s.notes.filter((n) => n.recipient === user)}
      account={account}
      run={run}
    />
  )
}
createRoot(document.getElementById("root")!).render(<Demo />)
