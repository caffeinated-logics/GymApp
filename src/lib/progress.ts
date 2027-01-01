import type { Exercise, Workout } from './types'
import { setWeightList } from './weights'

/** Pull the first number out of free text: "60 kg" → 60, "62,5" → 62.5, "BW" → null. */
export function parseWeight(text: string): number | null {
  const m = text.match(/\d+(?:[.,]\d+)?/)
  if (!m) return null
  const n = Number(m[0].replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Heaviest set of an exercise (per-set weights if used, otherwise the single weight). */
export function topWeight(e: Exercise): number | null {
  const texts = e.setWeights ? setWeightList(e) : [e.weight]
  const nums = texts.map(parseWeight).filter((n): n is number => n !== null)
  return nums.length ? Math.max(...nums) : null
}

export const normName = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ')

export interface Point {
  date: string
  top: number
}

export interface ExerciseHistory {
  key: string
  /** Display name (as most recently typed). */
  name: string
  /** One point per day with that day's heaviest weight, oldest → newest. */
  points: Point[]
  /** Number of workouts this exercise appears in (with or without a numeric weight). */
  sessions: number
}

export function buildHistories(workouts: Workout[]): ExerciseHistory[] {
  const byKey = new Map<string, { name: string; nameDate: string; days: Map<string, number>; sessions: number }>()
  for (const w of workouts) {
    for (const e of w.exercises) {
      const key = normName(e.name)
      if (!key) continue
      const h = byKey.get(key) ?? { name: e.name.trim(), nameDate: '', days: new Map(), sessions: 0 }
      h.sessions++
      if (w.date >= h.nameDate) {
        h.name = e.name.trim()
        h.nameDate = w.date
      }
      const top = topWeight(e)
      if (top !== null) h.days.set(w.date, Math.max(h.days.get(w.date) ?? -Infinity, top))
      byKey.set(key, h)
    }
  }
  return [...byKey.entries()].map(([key, h]) => ({
    key,
    name: h.name,
    sessions: h.sessions,
    points: [...h.days.entries()].map(([date, top]) => ({ date, top })).sort((a, b) => a.date.localeCompare(b.date)),
  }))
}

/**
 * Keys ("workoutId:exerciseId") of exercises that beat every earlier day's heaviest weight.
 * The very first time an exercise is logged is not a PR, it's the baseline.
 */
export function findPRs(workouts: Workout[]): Set<string> {
  const prs = new Set<string>()
  const byKey = new Map<string, { date: string; top: number; id: string }[]>()
  for (const w of workouts) {
    for (const e of w.exercises) {
      const key = normName(e.name)
      const top = topWeight(e)
      if (!key || top === null) continue
      byKey.set(key, [...(byKey.get(key) ?? []), { date: w.date, top, id: `${w.id}:${e.id}` }])
    }
  }
  for (const entries of byKey.values()) {
    for (const cur of entries) {
      const earlier = entries.filter((o) => o.date < cur.date)
      if (earlier.length && cur.top > Math.max(...earlier.map((o) => o.top))) prs.add(cur.id)
    }
  }
  return prs
}
