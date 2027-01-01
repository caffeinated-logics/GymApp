import { useCallback, useState } from 'react'

const KEY = 'ironlog.weeklyGoal'
export const DEFAULT_GOAL = 4

function read(): number {
  try {
    const n = Number(localStorage.getItem(KEY))
    if (Number.isInteger(n) && n >= 1 && n <= 7) return n
  } catch {
    /* storage unavailable */
  }
  return DEFAULT_GOAL
}

/** Weekly gym-days target (1–7), remembered in this browser. */
export function useWeeklyGoal(): [number, (n: number) => void] {
  const [goal, setGoalState] = useState(read)
  const setGoal = useCallback((n: number) => {
    const v = Math.min(7, Math.max(1, Math.round(n)))
    setGoalState(v)
    try {
      localStorage.setItem(KEY, String(v))
    } catch {
      /* ignore */
    }
  }, [])
  return [goal, setGoal]
}
