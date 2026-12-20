// A game-style window frame with a title tab. Each look preset styles it differently (global.css).
import type { ReactNode } from 'react'

export function Panel({ title, className = '', children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-title">
        <span>{title}</span>
      </div>
      <div className="panel-body">{children}</div>
    </section>
  )
}
