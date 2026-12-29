import { useEffect, useId, useRef, type ReactNode } from 'react'

/** A modal sheet at the bottom of the screen. The browser traps focus and handles Escape. */
export function Dialog({
  title,
  onClose,
  keepOpen = false,
  children,
}: {
  title: string
  onClose: () => void
  /** Ignores taps next to it, for when typed text would be lost. */
  keepOpen?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    if (dialog && !dialog.open) dialog.showModal()
    return () => {
      dialog?.close()
      // By now the dialog has left the page, so the browser no longer does this.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current && !keepOpen) onClose()
      }}
    >
      <div className="sheet-dialog-inner">
        <h2 id={titleId} tabIndex={-1}>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
