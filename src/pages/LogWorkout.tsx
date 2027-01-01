import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BookmarkPlus, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { cloneExercises, uid, useWorkouts } from '../lib/store'
import { describeExercise, lastPerformed } from '../lib/autofill'
import { buildHistories } from '../lib/progress'
import { toISO } from '../lib/dates'
import { setWeightList } from '../lib/weights'
import type { Exercise, Template, Workout } from '../lib/types'

const blankExercise = (): Exercise => ({ id: uid(), name: '', weight: '', reps: '', sets: '' })

export default function LogWorkout() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { get, save, remove, workouts, templates, saveTemplate, removeTemplate } = useWorkouts()
  const navigate = useNavigate()
  const existing = id ? get(id) : undefined

  const [form, setForm] = useState<Workout>(
    () =>
      existing ?? {
        id: uid(),
        date: params.get('date') ?? toISO(new Date()),
        title: '',
        notes: '',
        exercises: [blankExercise()],
      },
  )

  const [tplMsg, setTplMsg] = useState('')
  const exerciseNames = useMemo(
    () => buildHistories(workouts).sort((a, b) => b.sessions - a.sessions).map((h) => h.name),
    [workouts],
  )

  if (id && !existing) {
    return (
      <div className="page">
        <div className="empty card">Workout not found.</div>
      </div>
    )
  }

  const setEx = (exId: string, patch: Partial<Exercise>) =>
    setForm((f) => ({ ...f, exercises: f.exercises.map((e) => (e.id === exId ? { ...e, ...patch } : e)) }))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const exercises = form.exercises
      .map((x) => (x.setWeights ? { ...x, setWeights: setWeightList(x) } : x)) // trim/pad to the number of sets
      .filter((x) => x.name.trim() || x.weight || x.setWeights?.some((w) => w.trim()) || x.reps || x.sets !== '')
    save({ ...form, exercises })
    navigate('/week')
  }

  const isBlank = (x: Exercise) => x.sets === '' && !x.reps && !x.weight && !x.setWeights && !x.name.trim()

  const applyTemplate = (t: Template) => {
    const hasContent = form.exercises.some((x) => !isBlank(x))
    if (hasContent && !confirm(`Replace the exercises below with the “${t.name}” template?`)) return
    setForm((f) => ({ ...f, title: f.title.trim() ? f.title : t.name, exercises: cloneExercises(t.exercises) }))
    setTplMsg('')
  }

  const onSaveTemplate = () => {
    const exs = form.exercises.filter((x) => !isBlank(x))
    if (!form.title.trim() || !exs.length) {
      setTplMsg('Add a workout name and at least one exercise first.')
      return
    }
    saveTemplate(form.title, exs.map((x) => (x.setWeights ? { ...x, setWeights: setWeightList(x) } : x)))
    setTplMsg(`Saved “${form.title.trim()}” as a template.`)
  }

  const onDelete = () => {
    if (confirm('Delete this workout?')) {
      remove(form.id)
      navigate('/history')
    }
  }

  return (
    <div className="page narrow">
      <header className="page-head">
        <div>
          <p className="eyebrow">{existing ? 'Edit session' : 'New session'}</p>
          <h1>{existing ? 'Edit workout' : 'Log a workout'}</h1>
        </div>
      </header>

      {!existing && templates.length > 0 && (
        <section className="card tpl-bar">
          <span className="tpl-label">Start from a template</span>
          <div className="chips">
            {templates.map((t) => (
              <span key={t.id} className="tpl-chip">
                <button type="button" onClick={() => applyTemplate(t)} title={`${t.exercises.length} exercises`}>
                  {t.name}
                </button>
                <button
                  type="button"
                  className="tpl-x"
                  aria-label={`Delete template ${t.name}`}
                  onClick={() => confirm(`Delete the “${t.name}” template?`) && removeTemplate(t.id)}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </section>
      )}

      <form className="card form" onSubmit={onSubmit}>
        <div className="form-row">
          <label className="field">
            <span>Workout name</span>
            <input
              placeholder="e.g. Push Day"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </label>
          <label className="field field-date">
            <span>Date</span>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </label>
        </div>

        <datalist id="exercise-names">
          {exerciseNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>

        <div className="ex-editor">
          <div className="ex-editor-head">
            <span>Exercise</span>
            <span>Sets</span>
            <span>Reps</span>
            <span>Weight</span>
            <span />
          </div>
          {form.exercises.map((ex, i) => (
            <div key={ex.id} className="ex-item">
              <div className="ex-editor-row">
                <input
                  aria-label={`Exercise ${i + 1} name`}
                  placeholder="Bench Press"
                  list="exercise-names"
                  autoComplete="off"
                  value={ex.name}
                  onChange={(e) => setEx(ex.id, { name: e.target.value })}
                />
                <input
                  aria-label="Sets"
                  type="number"
                  min={0}
                  placeholder="3"
                  value={ex.sets}
                  onChange={(e) => setEx(ex.id, { sets: e.target.value === '' ? '' : Number(e.target.value) })}
                />
                <input
                  aria-label="Reps"
                  placeholder="10"
                  value={ex.reps}
                  onChange={(e) => setEx(ex.id, { reps: e.target.value })}
                />
                {ex.setWeights ? (
                  <input aria-label="Weight (set below)" value="Per set ↓" disabled className="per-set-flag" />
                ) : (
                  <input
                    aria-label="Weight"
                    placeholder="60 kg"
                    value={ex.weight}
                    onChange={(e) => setEx(ex.id, { weight: e.target.value })}
                  />
                )}
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label="Remove exercise"
                  onClick={() => setForm((f) => ({ ...f, exercises: f.exercises.filter((x) => x.id !== ex.id) }))}
                >
                  <X size={16} />
                </button>
              </div>

              {(() => {
                if (ex.sets !== '' || ex.reps || ex.weight || ex.setWeights) return null
                const last = lastPerformed(workouts, ex.name, form.id)
                if (!last) return null
                return (
                  <button
                    type="button"
                    className="autofill"
                    onClick={() =>
                      setEx(ex.id, {
                        sets: last.sets,
                        reps: last.reps,
                        weight: last.weight,
                        setWeights: last.setWeights && [...last.setWeights],
                      })
                    }
                  >
                    <RotateCcw size={13} /> Use last time: <strong>{describeExercise(last)}</strong>
                  </button>
                )
              })()}

              <label className="per-set-toggle">
                <input
                  type="checkbox"
                  checked={!!ex.setWeights}
                  onChange={(e) =>
                    setEx(
                      ex.id,
                      e.target.checked
                        ? { setWeights: Array.from({ length: Number(ex.sets) || 0 }, () => ex.weight) }
                        : { setWeights: undefined, weight: ex.weight || ex.setWeights?.find((w) => w.trim()) || '' },
                    )
                  }
                />
                Different weight for each set
              </label>

              {ex.setWeights &&
                (setWeightList(ex).length === 0 ? (
                  <p className="hint">Enter the number of sets to set a weight for each one.</p>
                ) : (
                  <div className="set-weights">
                    {setWeightList(ex).map((w, si) => (
                      <label key={si} className="set-w">
                        <span>Set {si + 1}</span>
                        <input
                          aria-label={`${ex.name || 'Exercise'} set ${si + 1} weight`}
                          placeholder="60 kg"
                          value={w}
                          onChange={(e) => {
                            const next = setWeightList(ex)
                            next[si] = e.target.value
                            setEx(ex.id, { setWeights: next })
                          }}
                        />
                      </label>
                    ))}
                  </div>
                ))}
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ghost add-ex"
            onClick={() => setForm((f) => ({ ...f, exercises: [...f.exercises, blankExercise()] }))}
          >
            <Plus size={16} /> Add exercise
          </button>
        </div>

        <label className="field">
          <span>Notes (optional)</span>
          <textarea
            rows={3}
            placeholder="How did it feel? Any PRs?"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </label>

        {tplMsg && <p className="hint tpl-msg" role="status">{tplMsg}</p>}

        <div className="form-actions">
          {existing && (
            <button type="button" className="btn btn-danger" onClick={onDelete}>
              <Trash2 size={16} /> Delete
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onSaveTemplate}>
            <BookmarkPlus size={16} /> Save as template
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <Save size={16} /> Save workout
          </button>
        </div>
      </form>
    </div>
  )
}
