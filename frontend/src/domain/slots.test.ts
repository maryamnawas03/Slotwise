import { calculateSlots, mergeStaffSlots, overlaps, type SlotQuery } from './slots'
import { toLocalMinutes, minutesToTime, zonedToEpoch } from './time'

const timeZone = 'Asia/Colombo'
const date = '2026-12-15'

const at = (time: string, zone = timeZone, day = date) =>
  new Date(zonedToEpoch(day, time, zone)).toISOString()
const block = (start: string, end: string) => ({ startsAt: at(start), endsAt: at(end) })

function startTimes(overrides: Partial<SlotQuery> = {}) {
  const query: SlotQuery = {
    date,
    timeZone,
    windows: [{ start: '09:00', end: '12:00' }],
    busy: [],
    durationMin: 60,
    stepMin: 30,
    now: zonedToEpoch('2026-12-01', '00:00', timeZone),
    ...overrides,
  }
  return calculateSlots(query).map((slot) =>
    minutesToTime(toLocalMinutes(slot.startsAt, query.timeZone)),
  )
}

describe('calculateSlots', () => {
  it('fills the window and never runs past closing', () => {
    expect(startTimes()).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00'])
  })

  it('returns nothing on a day off or when the service does not fit', () => {
    expect(startTimes({ windows: [] })).toEqual([])
    expect(startTimes({ durationMin: 181 })).toEqual([])
    expect(startTimes({ durationMin: 180 })).toEqual(['09:00'])
  })

  it('removes every start that would overlap a booking, but allows back-to-back', () => {
    expect(startTimes({ busy: [block('10:00', '10:45')] })).toEqual(['09:00', '11:00'])
    expect(startTimes({ busy: [block('10:00', '11:00')] })).toEqual(['09:00', '11:00'])
  })

  it('handles busy blocks that overlap each other, enclose the window or touch its edges', () => {
    expect(startTimes({ busy: [block('09:00', '10:30'), block('10:00', '11:00')] })).toEqual([
      '11:00',
    ])
    expect(startTimes({ busy: [block('08:00', '13:00')] })).toEqual([])
    expect(startTimes({ busy: [block('08:00', '09:00'), block('12:00', '13:00')] })).toHaveLength(5)
  })

  it('treats a lunch break as two windows, in time order', () => {
    expect(
      startTimes({
        windows: [
          { start: '13:00', end: '15:00' },
          { start: '10:00', end: '12:00' },
        ],
      }),
    ).toEqual(['10:00', '10:30', '11:00', '13:00', '13:30', '14:00'])
  })

  it('hides past starts and respects the minimum notice', () => {
    const now = zonedToEpoch(date, '09:40', timeZone)
    expect(startTimes({ now })).toEqual(['10:00', '10:30', '11:00'])
    expect(startTimes({ now, minNoticeMin: 60 })).toEqual(['11:00'])
    expect(startTimes({ now: zonedToEpoch(date, '10:00', timeZone) })).toContain('10:00')
  })

  it('opens at the same wall-clock time in summer and winter', () => {
    const london = { timeZone: 'Europe/London', now: 0 }
    expect(startTimes({ ...london, date: '2026-01-15' })[0]).toBe('09:00')
    expect(startTimes({ ...london, date: '2026-07-15' })[0]).toBe('09:00')
  })

  it('keeps real durations when clocks go forward or back inside the window', () => {
    const base = {
      timeZone: 'America/New_York',
      windows: [{ start: '00:00', end: '04:00' }],
      durationMin: 60,
      stepMin: 60,
      now: 0,
    }
    // 4 wall-clock hours hold 3 real hours in spring and 5 in autumn.
    expect(startTimes({ ...base, date: '2026-03-08' })).toEqual(['00:00', '01:00', '03:00'])
    expect(startTimes({ ...base, date: '2026-11-01' })).toEqual([
      '00:00',
      '01:00',
      '01:00',
      '02:00',
      '03:00',
    ])
  })

  it('rejects a non-positive duration or step instead of looping', () => {
    expect(startTimes({ durationMin: 0 })).toEqual([])
    expect(startTimes({ stepMin: 0 })).toEqual([])
  })
})

describe('overlaps', () => {
  it('is half-open', () => {
    expect(overlaps(block('09:00', '10:00'), block('10:00', '11:00'))).toBe(false)
    expect(overlaps(block('09:00', '10:01'), block('10:00', '11:00'))).toBe(true)
  })
})

describe('mergeStaffSlots', () => {
  it('joins equal starts and keeps who is free', () => {
    const merged = mergeStaffSlots([
      { staffId: 'a', slots: [block('10:00', '11:00'), block('11:00', '12:00')] },
      { staffId: 'b', slots: [block('09:00', '10:00'), block('10:00', '11:00')] },
    ])
    expect(merged.map((slot) => slot.staffIds)).toEqual([['b'], ['a', 'b'], ['a']])
  })
})
