import { useEffect, useRef, type ReactNode } from 'react'

interface ModalProps {
  label: string
  header: ReactNode // left side of the top row; the close button sits on the right
  onClose: () => void
  width?: string
  children: ReactNode
}

/** Settings-style dialog: dimmed backdrop and Escape close it, clicks inside don't. */
export const Modal = ({ label, header, onClose, width = 'w-[min(22rem,calc(100vw-2rem))]', children }: ModalProps) => {
  // A ref keeps one Escape listener for the dialog's lifetime, however often onClose changes.
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseRef.current() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      data-testid="settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm"
    >
      <div
        data-testid="settings-panel"
        onClick={(e) => e.stopPropagation()}
        className={`${width} rounded-2xl border border-white/15 bg-neutral-900/95 p-5 text-white shadow-2xl`}
      >
        <div className="mb-4 flex items-center justify-between">
          {header}
          <button
            type="button"
            aria-label={`Close ${label.toLowerCase()}`}
            onClick={onClose}
            className="rounded-full px-2 text-lg leading-none text-white/50 hover:text-white"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
