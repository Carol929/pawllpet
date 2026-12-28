'use client'

import { useId, type ReactNode } from 'react'
import { Plus } from 'lucide-react'

/**
 * One expandable row. The content stays in the HTML while closed (so search
 * engines and in-page search still find it) but is inert, so it can't be
 * tabbed into or read out.
 */
export function Accordion({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  const id = useId()
  return (
    <div className={`accordion ${open ? 'accordion--open' : ''}`}>
      <button type="button" className="accordion-head" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span>{title}</span>
        <Plus size={20} strokeWidth={1.5} aria-hidden="true" className="accordion-icon" />
      </button>
      <div className="accordion-panel" id={id} inert={!open}>
        <div className="accordion-inner"><div className="accordion-body">{children}</div></div>
      </div>
    </div>
  )
}
