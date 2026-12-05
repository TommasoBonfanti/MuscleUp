import { useState } from 'react'
import { db, getOrCreateExercise } from './db'
import { Sheet, useLive } from './ui'
import type { Exercise } from './types'

export function ExercisePicker(props: { onPick: (ex: Exercise) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const all = useLive(() => db.exercises.orderBy('name').toArray()) ?? []
  const shown = all.filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()))
  const exact = all.some((e) => e.name.toLowerCase() === q.trim().toLowerCase())

  return (
    <Sheet title="Add exercise" left={<button className="link" onClick={props.onClose}>Cancel</button>}>
      <input className="field" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <div style={{ marginTop: 12 }}>
        {q.trim() && !exact && (
          <button className="list-item link" onClick={async () => props.onPick(await getOrCreateExercise(q))}>
            + Create “{q.trim()}”
          </button>
        )}
        {shown.map((e) => (
          <button key={e.id} className="list-item" onClick={() => props.onPick(e)}>
            <div style={{ fontWeight: 600 }}>{e.name}</div>
            {e.category && <div className="mut small">{e.category}</div>}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
