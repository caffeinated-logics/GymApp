import { useState } from 'react'
import { fmt, fromISO } from '../lib/dates'
import type { Point } from '../lib/progress'

const W = 640
const H = 260
const PAD = { top: 16, right: 20, bottom: 32, left: 46 }

/** Round the axis range outward to "nice" numbers so ticks are readable. */
function niceRange(min: number, max: number): [number, number] {
  if (min === max) return [Math.max(0, min - 5), max + 5]
  const span = max - min
  const step = Math.pow(10, Math.floor(Math.log10(span))) / 2
  return [Math.max(0, Math.floor((min - span * 0.1) / step) * step), Math.ceil((max + span * 0.1) / step) * step]
}

export default function LineChart({ points, unitLabel }: { points: Point[]; unitLabel: string }) {
  const [hover, setHover] = useState<number | null>(null)

  const times = points.map((p) => fromISO(p.date).getTime())
  const [t0, t1] = [Math.min(...times), Math.max(...times)]
  const [lo, hi] = niceRange(Math.min(...points.map((p) => p.top)), Math.max(...points.map((p) => p.top)))
  const x = (t: number) => PAD.left + (t1 === t0 ? (W - PAD.left - PAD.right) / 2 : ((t - t0) / (t1 - t0)) * (W - PAD.left - PAD.right))
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom)

  const coords = points.map((p, i) => ({ ...p, cx: x(times[i]), cy: y(p.top) }))
  const path = coords.map((c, i) => `${i ? 'L' : 'M'}${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(' ')
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
  const best = Math.max(...points.map((p) => p.top))
  const active = hover !== null ? coords[hover] : null

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Heaviest weight over time, ${unitLabel}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="chart-axis">
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </text>
          </g>
        ))}
        <text x={PAD.left} y={H - 8} className="chart-axis">{fmt.dayMonth(fromISO(points[0].date))}</text>
        {points.length > 1 && (
          <text x={W - PAD.right} y={H - 8} textAnchor="end" className="chart-axis">
            {fmt.dayMonth(fromISO(points[points.length - 1].date))}
          </text>
        )}

        {points.length > 1 && <path d={path} className="chart-line" />}
        {coords.map((c, i) => (
          <g key={c.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
            <circle cx={c.cx} cy={c.cy} r={14} fill="transparent" tabIndex={0} aria-label={`${fmt.dayMonth(fromISO(c.date))}: ${c.top}`} />
            <circle cx={c.cx} cy={c.cy} r={c.top === best ? 6 : 4} className={c.top === best ? 'chart-dot best' : 'chart-dot'} pointerEvents="none" />
          </g>
        ))}

        {active && (
          <g pointerEvents="none" transform={`translate(${Math.min(Math.max(active.cx, 60), W - 60)},${Math.max(active.cy - 14, 34)})`}>
            <rect x={-54} y={-32} width={108} height={32} rx={6} className="chart-tip" />
            <text textAnchor="middle" y={-18} className="chart-tip-val">{active.top} {unitLabel}</text>
            <text textAnchor="middle" y={-6} className="chart-tip-date">{fmt.dayMonth(fromISO(active.date))}</text>
          </g>
        )}
      </svg>
    </div>
  )
}
