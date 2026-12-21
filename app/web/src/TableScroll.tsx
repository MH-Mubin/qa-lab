import { ReactNode } from 'react'

/** Lets a wide table scroll inside its card. Focusable, so it can be scrolled with the keyboard too. */
export function TableScroll({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <div className="table-wrap" role="group" aria-labelledby={labelledBy} tabIndex={0}>
      {children}
    </div>
  )
}
