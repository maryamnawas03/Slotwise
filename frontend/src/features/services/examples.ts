import type { ServiceInput } from '@/api/contract'

/** Starting points for a new service. They carry no price, because only the owner knows it. */
export type ServiceExample = Pick<ServiceInput, 'name' | 'description' | 'durationMin'>

const example = (name: string, durationMin: number, description: string): ServiceExample => ({
  name,
  durationMin,
  description,
})

export const serviceExamples = {
  salon: [
    example('Haircut', 45, 'Consultation, wash, cut and finish'),
    example('Beard trim', 30, 'Shape, trim and hot towel'),
    example('Blow-dry and style', 60, 'Wash, blow-dry and styling'),
    example('Full colour', 120, 'Single-shade colour with gloss'),
    example('Manicure', 45, 'Shape, cuticle care and polish'),
  ],
  tutor: [
    example('Trial lesson', 30, 'Meet, set goals and try a short lesson'),
    example('One-to-one lesson', 60, 'A private lesson at your own pace'),
    example('Exam preparation', 90, 'Past papers and exam technique'),
    example('Homework help', 45, 'Work through the questions you’re stuck on'),
  ],
  clinic: [
    example('First consultation', 30, 'Talk through your concern and next steps'),
    example('Follow-up visit', 15, 'Review progress and results'),
    example('Health check', 45, 'A routine check with time for questions'),
    example('Physiotherapy session', 45, 'Assessment, treatment and exercises'),
  ],
} satisfies Record<string, ServiceExample[]>

export type ExampleType = keyof typeof serviceExamples

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Examples of a type that the business doesn't offer yet. */
export function unusedExamples(type: ExampleType, names: string[]): ServiceExample[] {
  return serviceExamples[type].filter(
    (option) => !names.some((name) => sameName(name, option.name)),
  )
}

/** Guesses the type from what is already on the list. */
function guessType(names: string[]): ExampleType {
  const types = Object.keys(serviceExamples) as ExampleType[]
  const matches = (type: ExampleType) =>
    serviceExamples[type].length - unusedExamples(type, names).length
  return types.reduce((best, type) => (matches(type) > matches(best) ? type : best))
}

const storageKey = (businessId: string) => `slotwise:example-type:${businessId}`

/** The type picked last time wins, because names are often changed after picking an example. */
export function initialType(businessId: string, names: string[]): ExampleType {
  const saved = localStorage.getItem(storageKey(businessId))
  return saved !== null && Object.hasOwn(serviceExamples, saved)
    ? (saved as ExampleType)
    : guessType(names)
}

export function rememberType(businessId: string, type: ExampleType) {
  localStorage.setItem(storageKey(businessId), type)
}
