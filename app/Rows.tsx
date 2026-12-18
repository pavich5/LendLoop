import type { Command, Listing, Loan } from "../convex/rules"
import { Icon, categoryIcons } from "./Icons"
import { format, interval } from "./dates"
type Summary = Pick<Listing, "name" | "category">

// These are reference illustrations, never user uploads. Unknown items use a category symbol.
const illustrations = [
  /\bdrill\b/i,
  /\btent\b/i,
  /\bstand mixer\b/i,
  /\bcircular saw\b/i,
  /\bsocket (kit|set)\b/i,
  /\bpressure washer\b/i,
  /\bpasta (roller|maker)\b/i,
  /\b(pruners|pruning shears)\b/i,
  /\bmower\b/i,
]
export function Illustration({ name, category }: Summary) {
  const i = illustrations.findIndex((r) => r.test(name))
  return (
    <span className={"picture photo-" + i} aria-hidden="true">
      {i < 0 ? (
        <span className="placeholderIcon">
          <Icon name={categoryIcons[category] ?? "package"} size={62} />
        </span>
      ) : (
        <span
          className="product"
          style={{ backgroundPosition: (i % 3) * 50 + "% " + Math.floor(i / 3) * 50 + "%" }}
        />
      )}
    </span>
  )
}
export function Availability({
  tool,
  today,
  brief = false,
}: {
  tool: Listing
  today: string
  brief?: boolean
}) {
  const out = tool.reserved.find((p) => p.start <= today)
  const label = !out
    ? "Available"
    : out.end < today
      ? "Overdue"
      : brief
        ? "On loan"
        : "On loan through " + format(out.end)
  return (
    <span className={"availability" + (out ? " away" : "")}>
      <i />
      {label}
    </span>
  )
}
export function Heart({
  active,
  toggle,
  name,
}: {
  active: boolean
  toggle: () => void
  name: string
}) {
  return (
    <button
      className="heart round"
      onClick={toggle}
      aria-label={(active ? "Unsave " : "Save ") + name}
      aria-pressed={active}
    >
      <Icon name="heart" size={19} filled={active} />
    </button>
  )
}
export function ToolCard({
  tool,
  saved,
  toggle,
  view,
  today,
}: {
  tool: Summary | Listing
  saved: boolean
  toggle?: (id: string) => void
  view?: (item: Listing) => void
  today: string
}) {
  const t = "id" in tool ? tool : null
  return (
    <article className={"toolCard" + (t ? " memberCard" : "")}>
      <div className="toolImage">
        <Illustration {...tool} />
        {t && <Availability brief tool={t} today={today} />}
        {t && toggle && <Heart name={t.name} active={saved} toggle={() => toggle(t.id)} />}
      </div>
      <div className="cardInfo">
        <h3>
          {t && view ? (
            <button className="hit" aria-label={"View " + t.name} onClick={() => view(t)}>
              {t.name}
            </button>
          ) : (
            tool.name
          )}
        </h3>
        <div className="meta">
          <span>{tool.category}</span>
          {t && (
            <>
              <b>·</b>
              <span>{t.condition}</span>
            </>
          )}
        </div>
        {t?.mine && (
          <span className="ownerFlag" title="Your listing" aria-label="Your listing">
            <Icon name="user" size={17} />
          </span>
        )}
      </div>
    </article>
  )
}
export function LoanRow({
  loan: l,
  today,
  busy,
  execute,
  category,
}: {
  loan: Loan
  today: string
  busy: boolean
  execute: (c: Command) => Promise<void>
  category: string
}) {
  const overdue = l.status === "approved" && l.end < today
  const action = (status: Loan["status"], text: string, primary = false) => (
    <button
      className={primary ? "primary" : "neutral"}
      disabled={busy}
      onClick={() => execute({ kind: "decide", id: l.id, status })}
    >
      {text}
    </button>
  )
  return (
    <article className="loanRow">
      <div className="loanPicture">
        <Illustration name={l.name} category={category} />
      </div>
      <div className="loanInfo">
        <div className="loanName">
          <h3>{l.name}</h3>
          <span className={"state " + (overdue ? "overdue" : l.status)}>
            {overdue ? "Overdue" : l.status}
          </span>
        </div>
        <p>
          <Icon name="calendar" size={16} />
          {interval(l)}
        </p>
        <small>{l.activity}</small>
      </div>
      <div className="actions">
        {l.incoming && l.status === "pending" && (
          <>
            {action("declined", "Decline")}
            {action("approved", "Approve", true)}
          </>
        )}
        {l.mine && l.status === "pending" && action("cancelled", "Cancel request")}
        {l.incoming && l.status === "approved" && action("returned", "Mark returned", true)}
      </div>
    </article>
  )
}
