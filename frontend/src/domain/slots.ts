import { MINUTE, zonedToEpoch, type LocalDate, type LocalTime } from './time'

export interface TimeWindow {
  start: LocalTime
  end: LocalTime
}

export interface Interval {
  startsAt: string
  endsAt: string
}

export interface SlotQuery {
  /** Day to fill, on the business's calendar. */
  date: LocalDate
  timeZone: string
  /** Working hours for that weekday. Several windows model a split shift or lunch break. */
  windows: TimeWindow[]
  /** Anything that blocks the person: confirmed bookings and time off. */
  busy: Interval[]
  durationMin: number
  /** Distance between two offered start times. */
  stepMin: number
  now: number
  /** How far ahead a customer must book. */
  minNoticeMin?: number
}

/** Half-open intervals: a booking ending at 10:00 does not block one starting at 10:00. */
export function overlaps(a: Interval, b: Interval): boolean {
  return (
    Date.parse(a.startsAt) < Date.parse(b.endsAt) && Date.parse(b.startsAt) < Date.parse(a.endsAt)
  )
}

/**
 * Free slots for one staff member on one day. Pure: no clock, storage or device time zone.
 *
 * Window edges are converted to instants first and the grid then advances in elapsed time,
 * so a slot always lasts `durationMin` real minutes, even on a daylight-saving change.
 */
export function calculateSlots(query: SlotQuery): Interval[] {
  const { date, timeZone, durationMin, stepMin, now, minNoticeMin = 0 } = query
  if (durationMin <= 0 || stepMin <= 0) return []

  const earliest = now + minNoticeMin * MINUTE
  const duration = durationMin * MINUTE
  const busy = query.busy.map(({ startsAt, endsAt }) => ({
    start: Date.parse(startsAt),
    end: Date.parse(endsAt),
  }))

  return query.windows
    .map((window) => ({
      start: zonedToEpoch(date, window.start, timeZone),
      end: zonedToEpoch(date, window.end, timeZone),
    }))
    .sort((a, b) => a.start - b.start)
    .flatMap((window) => {
      const slots: Interval[] = []
      for (let start = window.start; start + duration <= window.end; start += stepMin * MINUTE) {
        const end = start + duration
        const isFree = !busy.some((block) => start < block.end && block.start < end)
        if (start >= earliest && isFree) {
          slots.push({
            startsAt: new Date(start).toISOString(),
            endsAt: new Date(end).toISOString(),
          })
        }
      }
      return slots
    })
}

export interface StaffSlot extends Interval {
  staffIds: string[]
}

/** Combines per-person slots for "anyone available", keeping who could take each one. */
export function mergeStaffSlots(perStaff: { staffId: string; slots: Interval[] }[]): StaffSlot[] {
  const byStart = new Map<string, StaffSlot>()
  for (const { staffId, slots } of perStaff) {
    for (const slot of slots) {
      const existing = byStart.get(slot.startsAt)
      if (existing) existing.staffIds.push(staffId)
      else byStart.set(slot.startsAt, { ...slot, staffIds: [staffId] })
    }
  }
  return [...byStart.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
}
