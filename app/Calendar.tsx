"use client"

import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { day, type Period } from "../convex/rules"

const empty = { start: "", end: "" }
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
const monthLabel = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const dayLabel = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" })
const shortLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})
const oneDay = 86_400_000
const dateOf = (iso: string) => new Date(iso + "T00:00:00Z")
const mondayIndex = (d: Date) => (d.getUTCDay() + 6) % 7

function shiftMonth(date: Date, delta: number) {
  const month = date.getUTCMonth() + delta
  const year = date.getUTCFullYear()
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return day(Date.UTC(year, month, Math.min(date.getUTCDate(), last)))
}
function Chevron({ previous = false }: { previous?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      stroke="currentColor"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={previous ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  )
}

export function Calendar({
  reserved,
  onChange,
}: {
  reserved: Period[]
  onChange: (period: Period) => void
}) {
  const today = day()
  const [cursor, setCursor] = useState(today)
  const [choice, setChoice] = useState(empty)
  const [hover, setHover] = useState("")
  const activeDay = useRef<HTMLButtonElement>(null)
  const focusAfterMove = useRef(false)
  const { start, end } = choice
  const selectingEnd = !!start && !end
  const date = dateOf(cursor)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  const base = Date.UTC(year, month, 1)
  const padding = mondayIndex(new Date(base))
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const weeks = Math.ceil((padding + count) / 7)
  const overdue = reserved.some((r) => r.end < today)
  // While choosing a return, stop at the first intervening reservation.
  const obstructed = (iso: string) =>
    reserved.some((r) => r.start <= iso && r.end >= (selectingEnd && iso >= start ? start : iso))
  const blocked = (iso: string) => iso < today || overdue || obstructed(iso)
  const previewEnd = end || (selectingEnd && hover >= start && !blocked(hover) ? hover : "")
  const firstMonth = cursor.slice(0, 7) === today.slice(0, 7)

  useEffect(() => {
    if (focusAfterMove.current) {
      activeDay.current?.focus()
      focusAfterMove.current = false
    }
  }, [cursor])

  function choose(next: Period) {
    setHover("")
    setChoice(next)
    onChange(next)
  }
  function move(target: string, focus = false) {
    const next = target < today ? today : target
    if (next === cursor) return
    focusAfterMove.current = focus
    setHover("")
    setCursor(next)
  }
  function navigate(e: KeyboardEvent<HTMLButtonElement>) {
    const origin = dateOf(e.currentTarget.dataset.date ?? cursor)
    const position = mondayIndex(origin)
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowDown: 7,
      ArrowUp: -7,
      Home: -position,
      End: 6 - position,
    }
    let target: string
    if (e.key === "PageUp" || e.key === "PageDown")
      target = shiftMonth(origin, (e.shiftKey ? 12 : 1) * (e.key === "PageUp" ? -1 : 1))
    else if (Object.hasOwn(offsets, e.key))
      target = day(origin.getTime() + offsets[e.key] * oneDay)
    else return
    e.preventDefault()
    move(target, true)
  }

  function cell(n: number) {
    if (n < 1 || n > count) return <td key={n} />
    const iso = day(Date.UTC(year, month, n))
    const disabled = blocked(iso)
    const edge = iso === start || iso === end
    const inRange = !!start && iso >= start && iso <= previewEnd
    const rangeClass =
      inRange && start !== previewEnd
        ? iso === start
          ? "ll-first"
          : iso === previewEnd
            ? "ll-last"
            : "ll-between"
        : ""
    return (
      <td key={n} className={rangeClass} aria-selected={edge || (!!end && inRange)}>
        <button
          type="button"
          ref={iso === cursor ? activeDay : undefined}
          tabIndex={iso === cursor ? 0 : -1}
          data-date={iso}
          className={edge ? "ll-selected" : ""}
          aria-label={dayLabel.format(dateOf(iso))}
          aria-disabled={disabled}
          aria-current={iso === today ? "date" : undefined}
          onKeyDown={navigate}
          onPointerEnter={() => {
            if (selectingEnd) setHover(disabled ? "" : iso)
          }}
          onClick={() => {
            if (disabled) return
            move(iso)
            choose(selectingEnd && iso >= start ? { start, end: iso } : { start: iso, end: "" })
          }}
        >
          {n}
        </button>
      </td>
    )
  }

  const message = overdue
    ? "This tool is overdue."
    : !start
      ? "Choose a start date"
      : !end
        ? shortLabel.format(dateOf(start)) + " · Choose a return date"
        : start === end
          ? shortLabel.format(dateOf(start)) + " · Same day"
          : shortLabel.format(dateOf(start)) +
            " – " +
            shortLabel.format(dateOf(end)) +
            " · " +
            (1 + (Date.parse(end) - Date.parse(start)) / oneDay) +
            " days"

  return (
    <div className="ll-calendar">
      <div className="ll-calendar-head">
        <strong aria-live="polite">{monthLabel.format(date)}</strong>
        {!firstMonth && (
          <button type="button" className="ll-today" onClick={() => move(today, true)}>
            Today
          </button>
        )}
        <button
          type="button"
          aria-label="Previous month"
          disabled={firstMonth}
          onClick={() => move(shiftMonth(date, -1))}
        >
          <Chevron previous />
        </button>
        <button type="button" aria-label="Next month" onClick={() => move(shiftMonth(date, 1))}>
          <Chevron />
        </button>
      </div>
      <table
        role="grid"
        aria-label={monthLabel.format(date)}
        aria-multiselectable="true"
        onPointerLeave={() => setHover("")}
      >
        <thead>
          <tr>
            {weekdays.map((d) => (
              <th key={d} scope="col" aria-label={d}>
                {d.slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: weeks }, (_, week) => (
            <tr key={week}>
              {Array.from({ length: 7 }, (_, i) => cell(week * 7 + i - padding + 1))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ll-calendar-foot">
        <span role="status">{message}</span>
        {start && (
          <button
            type="button"
            onClick={() => {
              choose(empty)
              activeDay.current?.focus()
            }}
          >
            Clear
          </button>
        )}
      </div>
    </div>
  )
}
