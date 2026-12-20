// A number drawn digit by digit, so a changed digit can move on its own: re-inked in the logbook,
// flipped like a split-flap in the scoreboard (global.css, `.digit.changed`). Unchanged digits stay still,
// and nothing moves on first render - only when the value changes while you watch.
import { useRef } from 'react'

export function Digits({ value, className = '', index = 0 }: { value: number | string; className?: string; index?: number }) {
  const text = typeof value === 'number' ? Math.round(value).toLocaleString('en-US') : value
  // Remembered across renders: the last value, which digits changed then, and a counter that gives the
  // changed digits fresh keys (a remount restarts the CSS animation). Other re-renders keep the same keys,
  // so an animation is never cut short.
  const memo = useRef<{ text: string; changed: boolean[]; round: number } | null>(null)
  if (memo.current === null) memo.current = { text, changed: [...text].map(() => false), round: 0 }
  else if (memo.current.text !== text) {
    // Compare right-aligned, so 140 → 147 changes only the last digit and 99 → 100 changes all three.
    const old = memo.current.text.padStart(text.length, ' ').slice(-text.length)
    memo.current = { text, changed: [...text].map((ch, i) => old[i] !== ch), round: memo.current.round + 1 }
  }
  const { changed, round } = memo.current
  return (
    <span className={`digits ${className}`} style={{ '--i': index } as React.CSSProperties} aria-label={text}>
      {[...text].map((ch, i) => (
        <span key={`${i}-${changed[i] ? round : 0}`} className={`digit${changed[i] ? ' changed' : ''}${/\d/.test(ch) ? '' : ' sep'}`} aria-hidden>
          {ch}
        </span>
      ))}
    </span>
  )
}
