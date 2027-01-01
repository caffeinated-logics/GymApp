import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Exercise, Template, Workout } from './types'
import { addDays, startOfWeek, toISO } from './dates'
import { findPRs } from './progress'

const STORAGE_KEY = 'ironlog.workouts.v1'
const TEMPLATE_KEY = 'ironlog.templates.v1'

export const uid = () => Math.random().toString(36).slice(2, 10)

function seed(): Workout[] {
  // A few sample sessions so the app doesn't look empty on first launch.
  const mon = startOfWeek(new Date())
  const mk = (offset: number, title: string, ex: [string, string, string, number][]): Workout => ({
    id: uid(),
    date: toISO(addDays(mon, offset)),
    title,
    notes: '',
    exercises: ex.map(([name, weight, reps, sets]) => ({ id: uid(), name, weight, reps, sets })),
  })
  return [
    mk(0, 'Push Day', [
      ['Bench Press', '70 kg', '8', 4],
      ['Overhead Press', '40 kg', '10', 3],
      ['Tricep Pushdown', '25 kg', '12', 3],
    ]),
    mk(2, 'Pull Day', [
      ['Deadlift', '120 kg', '5', 3],
      ['Pull-ups', 'Bodyweight', '10, 8, 8', 3],
      ['Barbell Row', '60 kg', '10', 3],
    ]),
    mk(-3, 'Leg Day', [
      ['Back Squat', '90 kg', '6', 5],
      ['Romanian Deadlift', '70 kg', '10', 3],
    ]),
    mk(-6, 'Upper Body', [
      ['Incline DB Press', '26 kg', '10', 3],
      ['Lat Pulldown', '55 kg', '12', 3],
    ]),
  ].filter((w) => w.date <= toISO(new Date()))
}

function load(): Workout[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Workout[]
  } catch {
    /* ignore corrupt storage */
  }
  return seed()
}

function loadTemplates(): Template[] {
  try {
    const raw = localStorage.getItem(TEMPLATE_KEY)
    if (raw) return JSON.parse(raw) as Template[]
  } catch {
    /* ignore corrupt storage */
  }
  return []
}

/** Fresh copy of exercises with new ids, so templates and workouts never share objects. */
export function cloneExercises(exs: Exercise[]): Exercise[] {
  return exs.map((e) => ({ ...e, id: uid(), setWeights: e.setWeights && [...e.setWeights] }))
}

interface Store {
  workouts: Workout[]
  templates: Template[]
  /** Save a template; one with the same name (ignoring case) is overwritten. */
  saveTemplate: (name: string, exercises: Exercise[]) => void
  removeTemplate: (id: string) => void
  get: (id: string) => Workout | undefined
  save: (w: Workout) => void
  remove: (id: string) => void
  /** "workoutId:exerciseId" keys of exercises that set a new personal record. */
  prKeys: Set<string>
  /** Add new workouts and/or remove existing ones in a single update. */
  applyChanges: (add: Workout[], removeIds?: string[]) => void
  /** Restore from backup. 'replace' wipes current data; 'merge' adds/overwrites by id. */
  importAll: (ws: Workout[], mode: 'replace' | 'merge', templates?: Template[]) => void
}

const Ctx = createContext<Store | null>(null)

export function WorkoutProvider({ children }: { children: ReactNode }) {
  const [workouts, setWorkouts] = useState<Workout[]>(load)
  const [templates, setTemplates] = useState<Template[]>(loadTemplates)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts))
    } catch {
      /* storage full or unavailable */
    }
  }, [workouts])

  useEffect(() => {
    try {
      localStorage.setItem(TEMPLATE_KEY, JSON.stringify(templates))
    } catch {
      /* storage full or unavailable */
    }
  }, [templates])

  const store = useMemo<Store>(
    () => ({
      workouts: [...workouts].sort((a, b) => b.date.localeCompare(a.date)),
      prKeys: findPRs(workouts),
      templates,
      saveTemplate: (name, exercises) =>
        setTemplates((prev) => {
          const key = name.trim().toLowerCase()
          const same = prev.find((t) => t.name.trim().toLowerCase() === key)
          const next: Template = { id: same?.id ?? uid(), name: name.trim(), exercises: cloneExercises(exercises) }
          return same ? prev.map((t) => (t === same ? next : t)) : [...prev, next]
        }),
      removeTemplate: (id) => setTemplates((prev) => prev.filter((t) => t.id !== id)),
      get: (id) => workouts.find((w) => w.id === id),
      save: (w) =>
        setWorkouts((prev) =>
          prev.some((p) => p.id === w.id) ? prev.map((p) => (p.id === w.id ? w : p)) : [...prev, w],
        ),
      remove: (id) => setWorkouts((prev) => prev.filter((p) => p.id !== id)),
      applyChanges: (add, removeIds = []) =>
        setWorkouts((prev) => [...prev.filter((p) => !removeIds.includes(p.id)), ...add]),
      importAll: (ws, mode, ts) => {
        setWorkouts((prev) => {
          if (mode === 'replace') return ws
          const byId = new Map(prev.map((w) => [w.id, w]))
          for (const w of ws) byId.set(w.id, w)
          return [...byId.values()]
        })
        if (ts) {
          setTemplates((prev) => {
            if (mode === 'replace') return ts
            const byId = new Map(prev.map((t) => [t.id, t]))
            for (const t of ts) byId.set(t.id, t)
            return [...byId.values()]
          })
        }
      },
    }),
    [workouts, templates],
  )

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useWorkouts() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useWorkouts must be used inside WorkoutProvider')
  return s
}

/** Number of distinct days trained (multiple sessions on one day count once). */
export function countDays(ws: Workout[]): number {
  return new Set(ws.map((w) => w.date)).size
}
