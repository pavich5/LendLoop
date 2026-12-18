import { ClerkProvider } from "@clerk/nextjs"
import "./style.css"
import "./calendar.css"
import type { ReactNode } from "react"
export const viewport = { colorScheme: "only light", themeColor: "#ffffff" }
export const metadata = {
  title: "LendLoop · Neighborhood tool library",
  description: "Find a tool nearby or lend one of your own.",
}
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  )
}
