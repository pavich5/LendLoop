// A single stroke weight and grid across filters, requests, and account actions.
const paths = {
  grid: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  drill:
    "M3 5h12v8H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm12 2h3v4h-3m3-2h4M6 13l-1 6h5l1-6M4 20h8M5 8h2m-2 2h2",
  garden: "M12 22v-8M12 16C12 9 4 10 2 10c0 4 2 8 10 6ZM12 13C11 5 17 3 22 3c0 6-2 10-10 10Z",
  tent: "m2 20 12-17m8 17L10 3M3 20h18m-12 0 3-7 3 7",
  kitchen: "M3 3v6a4 4 0 0 0 8 0V3M7 3v18m13-18c-4 2-5 6-5 11h5M20 3v18",
  wrench:
    "M20.5 8.8a6 6 0 0 1-7.8 5.1L6 20.6a2.3 2.3 0 0 1-3.2-3.2l6.7-6.7A6 6 0 0 1 16 3l-3.6 3.6 4 4 4.1-4.1Z",
  package: "m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5",
  heart:
    "M20.6 5.8a5.6 5.6 0 0 0-8 0l-.6.7-.6-.7a5.6 5.6 0 0 0-8 8L12 22l8.6-8.2a5.6 5.6 0 0 0 0-8Z",
  search: "M18 10.6a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5",
  sliders:
    "M3 7h4m4 0h10m-18 10h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  plus: "M5 12h14M12 5v14",
  close: "M6 6l12 12M18 6 6 18",
  down: "m6 9 6 6 6-6",
  back: "m15 5-7 7 7 7",
  bell: "M6 9a6 6 0 1 1 12 0c0 6 3 6 3 8H3c0-2 3-2 3-8Zm4 11a2.4 2.4 0 0 0 4 0",
  check: "m5 12 4 4L19 6",
  calendar:
    "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-3v6m10-6v6M3 11h18m-13 5h2",
  shield: "M12 2Q6 6 3.5 6v5q.5 7 8.5 11 8-4 8.5-11V6Q18 6 12 2Zm-4 10 3 3 5-6",
  cycle: "M3 11a9 9 0 1 1 2.5 7M3 5v6h6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v5l3 2",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
  edit: "M5 15 16 4a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L9 19l-6 2zM14 6l4 4",
  book: "M12 6c-3-2-7-2-10-2v15c3 0 7 0 10 2 3-2 7-2 10-2V4c-3 0-7 0-10 2v15",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1",
}
export type Glyph = keyof typeof paths
export function Icon({
  name,
  size = 20,
  filled = false,
}: {
  name: Glyph
  size?: number
  filled?: boolean
}) {
  return (
    <svg
      aria-hidden="true"
      className="glyph"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill={filled ? "currentColor" : "none"}
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
export function Brand({ home }: { home?: () => void }) {
  return (
    <button className="brand" type="button" onClick={home} aria-label="LendLoop home">
      <svg
        aria-hidden="true"
        width="45"
        height="38"
        viewBox="0 0 48 40"
        fill="none"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M25 25.5 21 30a9.5 9.5 0 0 1-14-13l8-8a9.5 9.5 0 0 1 14 13l-4 3.5"
          stroke="#83888e"
        />
        <path d="M23 14.5 27 10a9.5 9.5 0 0 1 14 13l-8 8a9.5 9.5 0 0 1-14-13z" stroke="#252628" />
        <path d="M25 25.5 29 22" stroke="#83888e" />
      </svg>
      LendLoop
    </button>
  )
}
export const categoryIcons: Record<string, Glyph> = {
  "Power tools": "drill",
  Garden: "garden",
  Camping: "tent",
  Kitchen: "kitchen",
  "Hand tools": "wrench",
  Other: "package",
}
