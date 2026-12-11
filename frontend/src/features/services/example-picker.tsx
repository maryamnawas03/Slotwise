import { useState } from 'react'
import { Segmented } from '@/components/ui/segmented'
import { initialType, rememberType, unusedExamples, type ServiceExample } from './examples'

export function ExamplePicker({
  businessId,
  existingNames,
  onPick,
}: {
  businessId: string
  existingNames: string[]
  onPick: (example: ServiceExample) => void
}) {
  const [type, setType] = useState(() => initialType(businessId, existingNames))
  const examples = unusedExamples(type, existingNames)
  return (
    <section aria-labelledby="examples" className="border-b pb-5">
      <h3 id="examples" className="text-sm font-medium">
        Start from an example
      </h3>
      <Segmented
        label="Type of business"
        className="mt-2 flex"
        value={type}
        onChange={(next) => {
          setType(next)
          rememberType(businessId, next)
        }}
        options={[
          { value: 'salon', label: 'Salon' },
          { value: 'tutor', label: 'Tutor' },
          { value: 'clinic', label: 'Clinic' },
        ]}
      />
      {examples.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {examples.map((example) => (
            <li key={example.name}>
              <button
                type="button"
                onClick={() => {
                  onPick(example)
                }}
                className="min-h-11 rounded-md border bg-surface px-3 text-sm font-medium transition-colors hover:border-primary hover:bg-sunken"
              >
                {example.name}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">You already offer all of these.</p>
      )}
    </section>
  )
}
