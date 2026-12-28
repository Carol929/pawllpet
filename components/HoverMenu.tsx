'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

/**
 * Small header menu (account, language). Opens on hover with a mouse, on click
 * or tap otherwise; closes on Escape, outside click, leaving, or choosing.
 */
export function HoverMenu({
  label,
  trigger,
  className = '',
  triggerClassName = 'icon-btn',
  children,
}: {
  label: string
  trigger: ReactNode
  className?: string
  triggerClassName?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const id = useId()

  const cancel = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null } }
  useEffect(() => cancel, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div
      ref={root}
      className={`hover-menu ${className}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') { cancel(); setOpen(true) } }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') { cancel(); timer.current = setTimeout(() => setOpen(false), 180) } }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false) }}
    >
      <button
        ref={button}
        type="button"
        className={triggerClassName}
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        // With a mouse the menu is already open from the hover, so a click
        // would shut it again; only toggle for touch and keyboard.
        onClick={(e) => { if (e.detail === 0 || !window.matchMedia('(hover: hover)').matches) setOpen((o) => !o) }}
      >
        {trigger}
      </button>
      {open && <div className="hover-menu-panel" id={id}>{children(() => setOpen(false))}</div>}
    </div>
  )
}
