"use client"
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs"
import { ConvexProviderWithClerk } from "convex/react-clerk"
import { ConvexReactClient, useConvexAuth, useMutation, useQuery } from "convex/react"
import { ConvexError } from "convex/values"
import { api } from "../convex/_generated/api"
import type { Id } from "../convex/_generated/dataModel"
import { Board } from "./Board"
import { Public } from "./Public"
import type { Command } from "../convex/rules"
const client = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!)
function command(input: Command) {
  if (input.kind === "decide") return { ...input, id: input.id as Id<"loans"> }
  if (input.kind === "save") return { ...input, id: input.id as Id<"tools"> | undefined }
  return { ...input, id: input.id as Id<"tools"> }
}
function Home() {
  const { isAuthenticated, isLoading } = useConvexAuth()
  const { isSignedIn, userId } = useAuth()
  const tools = useQuery(api.board.shelf, isAuthenticated ? "skip" : {})
  const data = useQuery(api.board.dashboard, isAuthenticated ? {} : "skip")
  const notes = useQuery(api.board.notifications, isAuthenticated ? {} : "skip")
  const apply = useMutation(api.board.apply)
  if (isLoading) return <main role="status">Opening the tool library…</main>
  if (isSignedIn && !isAuthenticated)
    return (
      <main className="wrapper">
        <UserButton />
        <p>We couldn’t verify your session. Try signing in again.</p>
      </main>
    )
  if (!isAuthenticated)
    return (
      <Public
        tools={tools}
        signIn={
          <SignInButton mode="modal">
            <button>Sign in to lend or borrow</button>
          </SignInButton>
        }
      />
    )
  if (!data) return <main role="status">Checking your loans…</main>
  return (
    <Board
      key={userId}
      scope={userId ?? "member"}
      data={data}
      account={<UserButton />}
      notes={notes ?? []}
      run={async (input) => {
        try {
          await apply({ command: command(input) })
        } catch (e) {
          throw new Error(
            e instanceof ConvexError
              ? String(e.data)
              : "Couldn’t save changes. Check your connection and retry.",
          )
        }
      }}
    />
  )
}
export default function Page() {
  return (
    <ConvexProviderWithClerk client={client} useAuth={useAuth}>
      <Home />
    </ConvexProviderWithClerk>
  )
}
