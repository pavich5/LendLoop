import { useState, type ReactNode } from "react"
import { conditions, day, type Listing } from "../convex/rules"
import { categoryIcons, Icon } from "./Icons"
import { Dialog } from "./Dialog"
import { ToolCard } from "./Rows"

type Item = Pick<Listing, "name" | "category"> | Listing
const groups = ["All tools", "Power tools", "Garden", "Camping", "Kitchen", "Hand tools", "Other"]
const initial = { now: false, trusted: false, condition: "", order: "default" }
type Filters = typeof initial
function selection(filters: Filters) {
  return (
    Number(filters.now) +
    Number(filters.trusted) +
    Number(!!filters.condition) +
    Number(filters.order !== "default")
  )
}
function FiltersPanel({
  value,
  apply,
  close,
}: {
  value: Filters
  apply: (v: Filters) => void
  close: () => void
}) {
  const [next, update] = useState(value)
  return (
    <Dialog close={close} title="Filters">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          apply(next)
          close()
        }}
      >
        <div className="choices">
          {(["now", "trusted"] as const).map((k) => (
            <label className="choice" key={k}>
              {k === "now" ? "Available today" : "Trusted lenders only"}
              <input
                type="checkbox"
                checked={next[k]}
                onChange={(e) => update({ ...next, [k]: e.target.checked })}
              />
            </label>
          ))}
        </div>
        <label>
          Condition
          <select
            value={next.condition}
            onChange={(e) => update({ ...next, condition: e.target.value })}
          >
            <option value="">Any condition</option>
            {conditions.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select value={next.order} onChange={(e) => update({ ...next, order: e.target.value })}>
            <option value="default">Newest first</option>
            <option value="az">Tool name (A–Z)</option>
            <option value="available">Available first</option>
          </select>
        </label>
        <footer className="pair">
          <button type="button" className="neutral" onClick={() => update(initial)}>
            Reset
          </button>
          <button className="primary">Apply filters</button>
        </footer>
      </form>
    </Dialog>
  )
}
function unavailable(item: Item, today: string) {
  return "reserved" in item && item.reserved.some((r) => r.start <= today)
}
export function Empty({
  icon = "search",
  title,
  children,
}: {
  icon?: "search" | "heart" | "package" | "bell" | "calendar"
  title: string
  children?: ReactNode
}) {
  return (
    <section className="empty">
      <span>
        <Icon name={icon} size={29} />
      </span>
      <h2>{title}</h2>
      {children}
    </section>
  )
}
export function Catalog({
  items,
  guest = false,
  saved = [],
  toggle,
  view,
  flat = false,
}: {
  items?: Item[]
  guest?: boolean
  saved?: string[]
  toggle?: (id: string) => void
  view?: (t: Listing) => void
  flat?: boolean
}) {
  const [draft, type] = useState(""),
    [search, find] = useState(""),
    [group, choose] = useState(groups[0])
  const [filters, filter] = useState(initial),
    [panel, open] = useState(false)
  const today = day()
  const words = search.toLocaleLowerCase().trim().split(/\s+/)
  const list = (items ?? []).filter((t) => {
    const text = (t.name + " " + t.category).toLocaleLowerCase()
    return (
      (group === "All tools" || group === t.category) &&
      words.every((word) => text.includes(word)) &&
      (!filters.now || !unavailable(t, today)) &&
      (!filters.trusted || ("trusted" in t && t.trusted)) &&
      (!filters.condition || ("condition" in t && t.condition === filters.condition))
    )
  })
  if (filters.order === "az") list.sort((a, b) => a.name.localeCompare(b.name))
  if (filters.order === "available")
    list.sort((a, b) => Number(unavailable(a, today)) - Number(unavailable(b, today)))
  const applied = selection(filters)
  const changed = !!search || applied > 0 || group !== "All tools"
  const reset = () => {
    find("")
    type("")
    choose(groups[0])
    filter(initial)
  }
  const clear = () => {
    find("")
    type("")
  }
  const searchBox = (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        find(draft.trim())
      }}
    >
      <Icon name="search" size={22} />
      <input
        aria-label="Search tools"
        placeholder="Search for tools..."
        type="search"
        value={draft}
        onChange={(e) => {
          type(e.target.value)
          if (!e.target.value) find("")
        }}
      />
      {draft && (
        <button type="button" className="round" onClick={clear} aria-label="Clear search">
          <Icon name="close" size={17} />
        </button>
      )}
      <button className="primary">Search</button>
    </form>
  )
  return (
    <>
      {!flat && (
        <section className="hero">
          <div className="scene" aria-hidden="true" />
          <div className="heroCopy">
            <h1>
              Borrow tools,
              <br />
              meet neighbors.
            </h1>
            {searchBox}
          </div>
        </section>
      )}
      <section className="explore" aria-label="Browse the tool library">
        {flat && searchBox}
        <div className="toolbar">
          <div className="rail" role="group" aria-label="Categories">
            {groups
              .filter((g) => g !== "Other" || items?.some((t) => t.category === g) || g === group)
              .map((g) => (
                <button
                  key={g}
                  className="chip"
                  aria-pressed={g === group}
                  onClick={() => choose(g)}
                >
                  <Icon name={categoryIcons[g] ?? "grid"} size={18} />
                  {g}
                </button>
              ))}
          </div>
          {!guest && (
            <button className="filterBtn" aria-haspopup="dialog" onClick={() => open(true)}>
              <Icon name="sliders" size={19} />
              <span>Filters</span>
              {applied > 0 && <b>{applied}</b>}
            </button>
          )}
        </div>
        {changed && (
          <div className="resultLine">
            <span role="status">
              {list.length} {list.length === 1 ? "tool" : "tools"}
              {search && <> for “{search}”</>}
            </span>
            <button className="textBtn" onClick={reset}>
              Clear all
            </button>
          </div>
        )}
        <div className="catalog">
          {!items
            ? Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="placeholder" aria-label="Loading tools" />
              ))
            : list.map((t, i) => (
                <ToolCard
                  key={"id" in t ? t.id : t.name + i}
                  tool={t}
                  saved={"id" in t && saved.includes(t.id)}
                  toggle={toggle}
                  view={view}
                  today={today}
                />
              ))}
        </div>
        {items &&
          !list.length &&
          (changed ? (
            <Empty title="No tools match">
              <p>Try a different name or category.</p>
              <button className="neutral" onClick={reset}>
                Clear all filters
              </button>
            </Empty>
          ) : (
            <Empty icon="package" title="No tools available yet">
              <p>Check back as neighbors add more tools.</p>
            </Empty>
          ))}
      </section>
      {panel && <FiltersPanel value={filters} apply={filter} close={() => open(false)} />}
    </>
  )
}
