import type { Exercise, Workout } from './types'
import { normName } from './progress'
import { weightLabel } from './weights'

const hasData = (e: Exercise) => e.sets !== '' || !!e.reps || !!e.weight || !!e.setWeights?.some((w) => w.trim())

/** The most recent time this exercise was logged (ignoring `excludeWorkoutId`), or undefined. */
export function lastPerformed(workouts: Workout[], name: string, excludeWorkoutId?: string): Exercise | undefined {
  const key = normName(name)
  if (!key) return undefined
  // `workouts` from the store are sorted newest first.
  for (const w of workouts) {
    if (w.id === excludeWorkoutId) continue
    const hit = w.exercises.find((e) => normName(e.name) === key && hasData(e))
    if (hit) return hit
  }
  return undefined
}

/** "3 × 10 @ 60 kg" */
export function describeExercise(e: Exercise): string {
  const parts = [e.sets !== '' ? `${e.sets} ×` : '', e.reps, e.weight || e.setWeights ? `@ ${weightLabel(e)}` : '']
  return parts.filter(Boolean).join(' ')
}
