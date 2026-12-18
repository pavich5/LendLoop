import { useState, type FormEvent } from "react"
import { categories, conditions, day, type Listing, type Command } from "../convex/rules"
import { interval } from "./dates"
import { Icon } from "./Icons"
import { Dialog } from "./Dialog"
import { Availability, Illustration, Heart } from "./Rows"
import { Calendar } from "./Calendar"
import { Empty } from "./Catalog"

export type Modal =
  | { kind: "save"; id?: string }
  | { kind: "detail" | "request" | "remove" | "trust"; id: string }
  | { kind: "notes" }
type SheetProps = {
  modal: Modal
  tool?: Listing
  notes: { id: string; message: string }[]
  admin: boolean
  pending: boolean
  busy: boolean
  warning: string
  show: (m: Modal | null) => void
  execute: (c: Command) => Promise<void>
  saved: boolean
  toggle: (id: string) => void
}

export function BoardSheet({
  modal,
  tool,
  admin,
  notes,
  busy,
  warning,
  show,
  execute,
  pending,
  saved,
  toggle,
}: SheetProps) {
  const [period, set] = useState({ start: "", end: "" })
  const close = () => {
    if (!busy) show(null)
  }
  const back = tool
    ? () => {
        if (!busy) show({ kind: "detail", id: tool.id })
      }
    : undefined
  const error = warning && <p role="alert">{warning}</p>
  if (modal.kind === "notes")
    return (
      <Dialog close={close} title="Inbox">
        {notes.length ? (
          <ul className="notes">
            {notes.map((n) => (
              <li key={n.id}>
                <span>
                  <Icon name="bell" size={18} />
                </span>
                <p>{n.message}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="bell" title="You’re all caught up">
            <p>New requests and reminders will appear here.</p>
          </Empty>
        )}
      </Dialog>
    )
  if (modal.id && !tool)
    return (
      <Dialog close={close} title="Listing removed">
        <p>This tool is no longer in the library.</p>
      </Dialog>
    )
  if (modal.kind === "save") {
    function submit(e: FormEvent<HTMLFormElement>) {
      e.preventDefault()
      const form = new FormData(e.currentTarget)
      const get = (key: string) => String(form.get(key) ?? "")
      void execute({
        kind: "save",
        id: tool?.id,
        details: {
          name: get("name"),
          description: get("description"),
          category: get("category"),
          condition: get("condition"),
        },
      })
    }
    return (
      <Dialog close={close} back={back} title={tool ? "Edit listing" : "List a tool"}>
        <form onSubmit={submit} className="stack">
          <label>
            Tool name
            <input
              type="text"
              placeholder="e.g. Cordless drill"
              name="name"
              required
              maxLength={60}
              defaultValue={tool?.name}
            />
          </label>
          <div className="fields">
            <label>
              Category
              <select name="category" defaultValue={tool?.category}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Condition
              <select name="condition" defaultValue={tool?.condition ?? "Good"}>
                {conditions.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Short description
            <textarea
              name="description"
              placeholder="What’s included? Anything the borrower should know?"
              rows={4}
              required
              maxLength={240}
              defaultValue={tool?.description}
            />
          </label>
          <p className="hint">
            <Icon name="shield" size={18} />
            Only the tool name and category are public. Leave out contact details.
          </p>
          {error}
          <button className="primary wide" disabled={busy}>
            {busy ? "Saving…" : "Save listing"}
          </button>
        </form>
      </Dialog>
    )
  }
  if (!tool) return null
  const id = tool.id
  if (modal.kind === "detail") {
    const overdue = tool.reserved.some((r) => r.end < day())
    return (
      <Dialog close={close} title={tool.name} variant="detail">
        <div className="toolImage">
          <Illustration {...tool} />
          <Availability tool={tool} today={day()} />
          <Heart name={tool.name} active={saved} toggle={() => toggle(id)} />
        </div>
        <div className="attributes">
          <span>
            {tool.category} · {tool.condition}
          </span>
          {tool.trusted && (
            <span className="verified">
              <Icon name="shield" size={16} />
              Trusted Lender
            </span>
          )}
        </div>
        <p className="description">{tool.description}</p>
        {tool.reserved.map((r) => (
          <p className="hint dates" key={r.start}>
            <Icon name="calendar" size={17} />
            Booked {interval(r)}
          </p>
        ))}
        {tool.mine ? (
          <div className="pair">
            <button className="neutral" onClick={() => show({ kind: "remove", id })}>
              Remove
            </button>
            <button className="primary" onClick={() => show({ kind: "save", id })}>
              <Icon name="edit" size={17} />
              Edit
            </button>
          </div>
        ) : (
          <button
            className="primary wide"
            disabled={pending || overdue}
            onClick={() => show({ kind: "request", id })}
          >
            <Icon name="calendar" />
            {pending ? "Request pending" : overdue ? "Waiting for return" : "Request dates"}
          </button>
        )}
        {admin && (!tool.mine || !tool.trusted) && (
          <div className="modActions">
            {!tool.trusted && (
              <button className="textBtn" onClick={() => show({ kind: "trust", id })}>
                Trust lender
              </button>
            )}
            {!tool.mine && (
              <button
                className="textBtn destructive"
                onClick={() => show({ kind: "remove", id })}
              >
                Remove listing
              </button>
            )}
          </div>
        )}
      </Dialog>
    )
  }
  if (modal.kind === "request")
    return (
      <Dialog close={close} back={back} title="Request dates">
        <div className="summary">
          <div className="mini">
            <Illustration {...tool} />
          </div>
          <div>
            <h3>{tool.name}</h3>
            <p>
              {tool.category} · {tool.condition}
            </p>
          </div>
        </div>
        <Calendar reserved={tool.reserved} onChange={set} />
        {error}
        <button
          className="primary wide"
          disabled={busy || !period.start || !period.end}
          onClick={() => execute({ kind: "request", id, period })}
        >
          {busy ? "Sending…" : "Send request"}
        </button>
      </Dialog>
    )
  const kind = modal.kind
  return (
    <Dialog close={close} title={kind === "remove" ? "Remove listing?" : "Trust this lender?"}>
      <p className="description">
        {kind === "trust"
          ? "The Trusted Lender badge will appear on all tools from this lender."
          : "“" +
            tool.name +
            "” will be removed from the library. Approved loans will still be visible." +
            (admin ? " Pending requests will be declined." : "")}
      </p>
      {error}
      <div className="pair">
        <button className="neutral" onClick={back}>
          Cancel
        </button>
        <button
          className={kind === "trust" ? "primary" : "danger"}
          disabled={busy}
          onClick={() => execute({ kind, id })}
        >
          {kind === "trust" ? "Trust lender" : "Remove listing"}
        </button>
      </div>
    </Dialog>
  )
}
