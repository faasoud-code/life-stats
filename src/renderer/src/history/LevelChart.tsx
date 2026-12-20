// A small SVG line chart of level over time (no chart library needed).
// Step line (XP arrives in jumps), 2px stroke, faint grid, one y-axis. Hovering shows a crosshair;
// the hovered day is shared with the other charts so they all show the same moment.
import { useEffect, useRef, useState } from 'react'
import type { HistoryPoint } from '@shared/history'
import { daysBetween } from '@shared/history'
import { shortDate } from '../lib/day'

interface Props {
  points: HistoryPoint[]
  color: string
  from: string
  to: string
  yMax: number
  height: number
  hoverDay: string | null
  onHover: (day: string | null) => void
  /** Show date labels under the chart. */
  xLabels?: boolean
  label: string
}

const PAD = { top: 8, right: 10, bottom: 18, left: 28 }

/** The value on a given day (the last point on or before it). */
export function valueAt(points: HistoryPoint[], day: string): HistoryPoint | null {
  let found: HistoryPoint | null = null
  for (const p of points) {
    if (p.day > day) break
    found = p
  }
  return found
}

export function LevelChart({ points, color, from, to, yMax, height, hoverDay, onHover, xLabels = true, label }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(300)

  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(120, e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])

  const span = Math.max(1, daysBetween(from, to))
  const plotW = width - PAD.left - PAD.right
  const plotH = height - PAD.top - PAD.bottom
  const x = (day: string) => PAD.left + (daysBetween(from, day) / span) * plotW
  const y = (level: number) => PAD.top + plotH - ((level - 1) / Math.max(1, yMax - 1)) * plotH

  // Step-after path: flat until the next change.
  let d = ''
  points.forEach((p, i) => {
    const px = x(p.day)
    const py = y(p.level)
    d += i === 0 ? `M${px},${py}` : `H${px}V${py}`
  })
  if (points.length) d += `H${x(to)}`

  const ticks = niceTicks(yMax)
  const hover = hoverDay ? valueAt(points, hoverDay) : null

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const scale = rect.width / width // the window may be zoomed (Settings → Look → Size)
    const px = (e.clientX - rect.left) / scale
    const t = Math.min(1, Math.max(0, (px - PAD.left) / plotW))
    onHover(addDays(from, Math.round(t * span)))
  }

  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} onMouseMove={onMove} onMouseLeave={() => onHover(null)} role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.left - 6} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">
              {t}
            </text>
          </g>
        ))}
        {xLabels && (
          <>
            <text x={PAD.left} y={height - 4} className="axis">
              {shortDate(from)}
            </text>
            <text x={width - PAD.right} y={height - 4} className="axis" textAnchor="end">
              {shortDate(to)}
            </text>
          </>
        )}
        <path d={d} fill="none" style={{ stroke: color }} strokeWidth={2} strokeLinejoin="round" />
        {hoverDay && (
          <line x1={x(hoverDay)} x2={x(hoverDay)} y1={PAD.top} y2={PAD.top + plotH} className="crosshair" />
        )}
        {hover && hoverDay && <circle cx={x(hoverDay)} cy={y(hover.level)} r={4} style={{ fill: color }} className="hover-dot" />}
      </svg>
    </div>
  )
}

function addDays(day: string, n: number): string {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10) + n))
  return d.toISOString().slice(0, 10)
}

/** 2-4 round level numbers for the y-axis. */
function niceTicks(max: number): number[] {
  const step = max <= 5 ? 1 : max <= 12 ? 2 : max <= 30 ? 5 : max <= 60 ? 10 : 20
  const out = [1]
  for (let v = step; v <= max; v += step) if (v - 1 >= step * 0.6) out.push(v) // keep labels apart
  return out
}
