import { useEffect, useRef, useState } from "react"
import { Icon } from "../app/Icons"

function Avatar({ user }: { user: string }) {
  if (user !== "Mira")
    return (
      <span className={"avatar " + user}>
        {user === "Guest" ? <Icon name="user" size={19} /> : user[0]}
      </span>
    )
  return (
    <svg aria-hidden="true" className="avatar" viewBox="0 0 48 48">
      <rect width="48" height="48" fill="#eee6dc" />
      <path fill="#302333" d="M9 38c4-9-4-30 14-31 22-2 12 22 18 30-9 5-25 5-32 1" />
      <path fill="#465467" d="M5 49q3-14 19-14t19 14" />
      <path fill="#cb744d" d="M19 27v10q6 5 10-1v-9" />
      <path fill="#f3ad7b" d="M15 18q-1 16 10 16 9-1 9-14l-2-6-9-3z" />
      <path fill="#302333" d="M12 21q2-12 12-11 11 0 12 12-5-1-10-8-3 6-14 7" />
      <g stroke="#37252d" strokeLinecap="round">
        <path d="M20 22v1m9-1v1" strokeWidth="1.7" />
        <path d="M22 27q3 3 5 0" fill="none" strokeWidth="1.35" />
      </g>
    </svg>
  )
}
export function Account({
  user,
  login,
  reset,
}: {
  user: string
  login: (name: string) => void
  reset: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [opened, set] = useState(false)
  useEffect(() => {
    if (!opened) return
    function leave(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) set(false)
    }
    document.addEventListener("pointerdown", leave)
    return () => document.removeEventListener("pointerdown", leave)
  }, [opened])
  return (
    <div
      className="account"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          set(false)
          ref.current?.querySelector("button")?.focus()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) set(false)
      }}
    >
      <button
        className="who"
        aria-label="Switch preview account"
        aria-expanded={opened}
        title={"Preview as " + user}
        onClick={() => set(!opened)}
      >
        <Avatar user={user} />
        <Icon name="down" size={16} />
      </button>
      {opened && (
        <div className="switcher">
          <strong>Preview as</strong>
          {["Mira", "Eli", "Noah", "Guest"].map((name) => (
            <button
              key={name}
              data-person={name}
              onClick={() => {
                set(false)
                login(name)
              }}
            >
              <Avatar user={name} />
              {name}
              {name === "Noah" && <small>Admin</small>}
              {name === user && <Icon name="check" size={17} />}
            </button>
          ))}
          <button
            onClick={() => {
              set(false)
              reset()
            }}
          >
            <Icon name="cycle" size={18} />
            Reset demo
          </button>
        </div>
      )}
    </div>
  )
}
