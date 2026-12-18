import { useState, useEffect, type ReactNode } from "react"
import { day, type BoardData, type Command } from "../convex/rules"
import { Brand, Icon } from "./Icons"
import { BoardSheet, type Modal } from "./Sheet"
import { Catalog, Empty } from "./Catalog"
import { LoanRow } from "./Rows"

const statusText: Record<Command["kind"], string> = {
  save: "Listing saved.",
  request: "Request sent to the lender.",
  decide: "Request updated.",
  remove: "Listing removed.",
  trust: "Lender marked as trusted.",
}
type Tab = "Browse tools" | "My listings" | "Requests" | "Saved" | "All loans"
const menu: Tab[] = ["Browse tools", "My listings", "Requests", "Saved"]
const blank: Record<Exclude<Tab, "Browse tools" | "Requests" | "All loans">, string> = {
  "My listings": "You haven’t listed any tools",
  Saved: "No saved tools yet",
}

function stored(key: string) {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? "[]")
    return Array.isArray(ids) ? ids.filter((n): n is string => typeof n === "string") : []
  } catch {
    return []
  }
}
export function Board({
  data,
  account,
  notes,
  run,
  scope,
}: {
  data: BoardData
  account: ReactNode
  notes: { id: string; message: string }[]
  run: (c: Command) => Promise<void>
  scope: string
}) {
  const [tab, select] = useState<Tab>("Browse tools")
  const [direction, choose] = useState<"Incoming requests" | "My requests">("Incoming requests")
  const [modal, open] = useState<Modal | null>(null)
  const [busy, lock] = useState(false)
  const [warning, warn] = useState("")
  const [notice, tell] = useState("")
  const [revision, refresh] = useState(0)
  const key = "lendloop:bookmarks:" + scope
  const [saved, save] = useState<string[]>(() => stored(key))
  const [lastRead, read] = useState(() => stored(key + ":inbox")[0])
  const today = day()
  const count = data.loans.filter((l) => l.incoming && l.status === "pending").length
  const unread = notes.length > 0 && notes[0].id !== lastRead
  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => tell(""), 3400)
    return () => clearTimeout(timeout)
  }, [notice])
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter((i) => i !== id) : [...saved, id]
    save(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* Bookmarks remain available for this tab. */
    }
  }
  function show(m: Modal | null) {
    warn("")
    tell("")
    open(m)
    if (m?.kind === "notes" && notes[0]) {
      read(notes[0].id)
      try {
        localStorage.setItem(key + ":inbox", JSON.stringify([notes[0].id]))
      } catch {
        /* session-only */
      }
    }
  }
  function navigate(next: Tab) {
    select(next)
    show(null)
    refresh((x) => x + 1)
    window.scrollTo(0, 0)
    if (next === "Requests") choose(count ? "Incoming requests" : "My requests")
  }
  async function execute(c: Command) {
    if (busy) return
    lock(true)
    warn("")
    tell("")
    try {
      await run(c)
      open(null)
      if (c.kind === "save" && !c.id) navigate("My listings")
      if (c.kind === "request") {
        navigate("Requests")
        choose("My requests")
      }
      tell(statusText[c.kind])
    } catch (err) {
      warn(err instanceof Error ? err.message : "Please try again.")
    } finally {
      lock(false)
    }
  }
  const tools = data.tools.filter((t) =>
    tab === "My listings" ? t.mine : tab === "Saved" ? saved.includes(t.id) : true,
  )
  const loans = data.loans.filter((l) =>
    tab === "All loans" ? data.admin : direction === "Incoming requests" ? l.incoming : l.mine,
  )
  const requests = tab === "Requests" || tab === "All loans"
  const active = modal && "id" in modal ? data.tools.find((t) => t.id === modal.id) : undefined
  const navigation: Tab[] = data.admin ? [...menu, "All loans"] : menu
  return (
    <>
      <header className="mast">
        <div className="wrapper mastInner">
          <Brand home={() => navigate("Browse tools")} />
          <nav className="menu" aria-label="Main navigation">
            {navigation.map((t) => (
              <button
                key={t}
                aria-label={t}
                onClick={() => navigate(t)}
                aria-current={t === tab ? "page" : undefined}
              >
                {t}
                {t === "Requests" && count > 0 && <span className="badge">{count}</span>}
              </button>
            ))}
          </nav>
          <div className="controls">
            <button className="primary add" onClick={() => show({ kind: "save" })}>
              <Icon name="plus" size={18} />
              List a tool
            </button>
            <span className="split" />
            <button
              className="round inbox"
              onClick={() => show({ kind: "notes" })}
              aria-label="Inbox"
            >
              <Icon name="bell" size={23} />
              {unread && <i />}
            </button>
            {account}
          </div>
        </div>
      </header>
      <main className="wrapper">
        {tab !== "Browse tools" && (
          <div className="pageTitle">
            <h1>{tab}</h1>
            {tab === "Saved" && <p>Tools you’ve bookmarked on this device.</p>}
            {tab === "My listings" && (
              <p>Choose a tool to update its details or remove it from the library.</p>
            )}
            {tab === "All loans" && <p>All lending activity across the neighborhood.</p>}
          </div>
        )}
        {!modal && warning && <p role="alert">{warning}</p>}
        {requests ? (
          <section className="requests">
            {tab === "Requests" && (
              <div className="segments">
                {(["Incoming requests", "My requests"] as const).map((d) => (
                  <button
                    key={d}
                    aria-pressed={d === direction}
                    onClick={() => {
                      choose(d)
                      warn("")
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
            {!loans.length ? (
              <Empty icon="calendar" title="No requests here yet">
                {tab === "Requests" && (
                  <button
                    className="neutral"
                    onClick={() =>
                      navigate(direction === "Incoming requests" ? "My listings" : "Browse tools")
                    }
                  >
                    {direction === "Incoming requests" ? "See my listings" : "Browse tools"}
                  </button>
                )}
              </Empty>
            ) : (
              loans.map((l) => (
                <LoanRow
                  key={l.id}
                  loan={l}
                  category={data.tools.find((t) => t.id === l.toolId)?.category ?? "Other"}
                  today={today}
                  execute={execute}
                  busy={busy}
                />
              ))
            )}
          </section>
        ) : !tools.length && (tab === "Saved" || tab === "My listings") ? (
          <Empty icon={tab === "Saved" ? "heart" : "package"} title={blank[tab]}>
            {tab === "Saved" ? (
              <button className="neutral" onClick={() => navigate("Browse tools")}>
                Browse tools
              </button>
            ) : (
              <button className="primary" onClick={() => show({ kind: "save" })}>
                List your first tool
              </button>
            )}
          </Empty>
        ) : (
          <Catalog
            key={revision}
            flat={tab !== "Browse tools"}
            items={tools}
            saved={saved}
            toggle={toggle}
            view={(tool) => show({ kind: "detail", id: tool.id })}
          />
        )}
        {notice && (
          <div className="toast" role="status">
            <Icon name="check" />
            {notice}
          </div>
        )}
      </main>
      {modal && (
        <BoardSheet
          key={modal.kind}
          modal={modal}
          tool={active}
          admin={data.admin}
          pending={data.loans.some(
            (l) => l.mine && l.toolId === active?.id && l.status === "pending",
          )}
          saved={active ? saved.includes(active.id) : false}
          toggle={toggle}
          notes={notes}
          busy={busy}
          warning={warning}
          show={show}
          execute={execute}
        />
      )}
    </>
  )
}
