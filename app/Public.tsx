import { useState, type ReactNode } from "react"
import type { Listing } from "../convex/rules"
import { Catalog } from "./Catalog"
import { Brand, Icon } from "./Icons"
import { Dialog } from "./Dialog"
export function Public({
  tools,
  signIn,
  account,
}: {
  tools?: Pick<Listing, "name" | "category">[]
  signIn: ReactNode
  account?: ReactNode
}) {
  const [info, open] = useState(false)
  const [revision, set] = useState(0)
  return (
    <>
      <header className="mast">
        <div className="wrapper mastInner guest">
          <Brand
            home={() => {
              set(revision + 1)
              window.scrollTo(0, 0)
            }}
          />
          <button className="help" onClick={() => open(true)}>
            <Icon name="book" size={18} />
            How it works
          </button>
          <div className="guestAction">{signIn}</div>
          {account}
        </div>
      </header>
      <main className="wrapper">
        <Catalog key={revision} items={tools} guest />
      </main>
      {info && (
        <Dialog title="How LendLoop works" close={() => open(false)}>
          <div className="guide">
            <div>
              <Icon name="search" />
              <div>
                <h3>Find a tool</h3>
                <p>Browse the tools available today. Only names and categories are public.</p>
              </div>
            </div>
            <div>
              <Icon name="calendar" />
              <div>
                <h3>Pick your dates</h3>
                <p>
                  Sign in and request a date range. The lender can approve or decline your
                  request.
                </p>
              </div>
            </div>
            <div>
              <Icon name="cycle" />
              <div>
                <h3>Return it on time</h3>
                <p>The lender confirms the return. Your inbox keeps you up to date.</p>
              </div>
            </div>
          </div>
          <div className="guestAction">{signIn}</div>
        </Dialog>
      )}
    </>
  )
}
