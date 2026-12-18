import { useEffect, useRef, type ReactNode } from "react"
import { Icon } from "./Icons"
export function Dialog({
  title,
  close,
  children,
  back,
  variant = "",
}: {
  title: string
  close: () => void
  children: ReactNode
  back?: () => void
  variant?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={"dialog " + variant}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-labelledby="dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="surface">
        <div className="dialogBar">
          {back && (
            <button aria-label="Back" type="button" className="round" onClick={back}>
              <Icon name="back" />
            </button>
          )}
          <h2 id="dialog-title">{title}</h2>
          <button aria-label="Close" type="button" className="round close" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
