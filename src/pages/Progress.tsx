import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trophy } from 'lucide-react'
import { useWorkouts } from '../lib/store'
import { buildHistories } from '../lib/progress'
import { fmt, fromISO } from '../lib/dates'
import LineChart from '../components/LineChart'

export default function Progress() {
  const { workouts } = useWorkouts()
  const histories = useMemo(
    () => buildHistories(workouts).sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name)),
    [workouts],
  )
  const [picked, setPicked] = useState<string>('')
  const current = histories.find((h) => h.key === picked) ?? histories.find((h) => h.points.length) ?? histories[0]

  if (!current) {
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <p className="eyebrow">Strength over time</p>
            <h1>Progress</h1>
          </div>
        </header>
        <div className="empty card">
          Log a few workouts with weights to see your progress. <Link to="/log">Log a workout</Link>.
        </div>
      </div>
    )
  }

  const pts = current.points
  const first = pts[0]
  const last = pts[pts.length - 1]
  const best = pts.length ? pts.reduce((a, b) => (b.top >= a.top ? b : a)) : null
  const change = first && last && pts.length > 1 ? last.top - first.top : null

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Strength over time</p>
          <h1>Progress</h1>
        </div>
        <label className="field select-field">
          <span>Exercise</span>
          <select value={current.key} onChange={(e) => setPicked(e.target.value)}>
            {histories.map((h) => (
              <option key={h.key} value={h.key}>
                {h.name} ({h.sessions}×)
              </option>
            ))}
          </select>
        </label>
      </header>

      {pts.length === 0 ? (
        <div className="empty card">
          No numeric weights logged for <strong>{current.name}</strong> yet. Weights like “60 kg” or “62.5” are charted;
          text like “bodyweight” isn’t.
        </div>
      ) : (
        <>
          <section className="stats">
            <div className="stat card">
              <span className="stat-icon orange"><Trophy size={20} /></span>
              <div>
                <div className="stat-value">{best!.top}</div>
                <div className="stat-label">Personal record · {fmt.dayMonth(fromISO(best!.date))}</div>
              </div>
            </div>
            <div className="stat card">
              <div>
                <div className="stat-value">{last.top}</div>
                <div className="stat-label">Latest · {fmt.dayMonth(fromISO(last.date))}</div>
              </div>
            </div>
            <div className="stat card">
              <div>
                <div className={`stat-value ${change !== null && change > 0 ? 'up' : ''}`}>
                  {change === null ? '—' : `${change > 0 ? '+' : ''}${Math.round(change * 100) / 100}`}
                </div>
                <div className="stat-label">Since first logged</div>
              </div>
            </div>
          </section>

          <section className="card">
            <h2 className="card-title">Heaviest weight per session</h2>
            {pts.length === 1 && <p className="muted-text">Only one session so far. Log it again to see a trend line.</p>}
            <LineChart points={pts} unitLabel="" />
            <p className="hint">
              Uses the number in each weight (units are ignored, so stick to one unit per exercise). With per-set
              weights, the heaviest set counts.
            </p>
          </section>
        </>
      )}
    </div>
  )
}
