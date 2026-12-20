// A block on a screen. "sheet" = the main thing on the screen (the page / the board), drawn as the object
// itself. "quiet" = secondary information: no frame, just a small heading. Headings are sentence case.
import type { ReactNode } from 'react'

interface Props {
  title?: string
  /** Small text next to the heading (a count, a hint). */
  aside?: ReactNode
  variant?: 'sheet' | 'quiet'
  className?: string
  children: ReactNode
}

export function Panel({ title, aside, variant = 'sheet', className = '', children }: Props) {
  return (
    <section className={`panel panel-${variant} ${className}`}>
      {(title || aside) && (
        <header className="panel-head">
          {title && <h2 className="panel-title">{title}</h2>}
          {aside && <span className="panel-aside">{aside}</span>}
        </header>
      )}
      {children}
    </section>
  )
}
