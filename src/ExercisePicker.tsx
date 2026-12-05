import { getOrCreateExercise } from './db'
import { muscleLine, useExerciseFilter } from './Exercises'
import { Sheet } from './ui'
import type { Exercise } from './types'

export function ExercisePicker(props: { onPick: (ex: Exercise) => void; onClose: () => void }) {
  const { q, shown, all, controls } = useExerciseFilter()
  const exact = all.some((e) => e.name.toLowerCase() === q.trim().toLowerCase())

  return (
    <Sheet title="Add exercise" left={<button className="link" onClick={props.onClose}>Cancel</button>}>
      {controls}
      <div>
        {q.trim() && !exact && (
          <button className="list-item link" onClick={async () => props.onPick(await getOrCreateExercise(q))}>
            + Create “{q.trim()}”
          </button>
        )}
        {shown.map((e) => (
          <button key={e.id} className="list-item" onClick={() => props.onPick(e)}>
            <div style={{ fontWeight: 600 }}>{e.name}</div>
            <div className="mut small">{muscleLine(e.name)}</div>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
