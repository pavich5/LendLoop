const encoder = new TextEncoder()
async function key(secret: string) {
  if (!secret || secret.length < 32) throw Error("Missing signing configuration")
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  )
}
export async function sign(secret: string, body: string) {
  const bytes = await crypto.subtle.sign("HMAC", await key(secret), encoder.encode(body))
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, "0")).join("")
}
export async function verify(
  secret: string,
  body: string,
  mac: string,
  route: string,
  now = Date.now(),
) {
  if (!/^[0-9a-f]{64}$/.test(mac) || body.length > 1024) return null
  const bytes = Uint8Array.from(mac.match(/../g)!, (x) => parseInt(x, 16))
  if (!(await crypto.subtle.verify("HMAC", await key(secret), bytes, encoder.encode(body))))
    return null
  try {
    const x = JSON.parse(body)
    if (
      x.route !== route ||
      !Number.isSafeInteger(x.time) ||
      Math.abs(now - x.time) > 300000 ||
      typeof x.id !== "string"
    )
      return null
    return x.id as string
  } catch {
    return null
  }
}
