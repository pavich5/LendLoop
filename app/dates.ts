export const format = (s: string) =>
  new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
export const interval = (r: { start: string; end: string }) =>
  format(r.start) + " – " + format(r.end)
