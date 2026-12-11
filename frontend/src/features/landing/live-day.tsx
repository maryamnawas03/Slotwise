import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

const hours = ['9:00', '10:00', '11:00', '12:00', '13:00', '14:00']

const columns = [
  { name: 'Nimal', tone: '[--tone:var(--chart-1)]' },
  { name: 'Amaya', tone: '[--tone:var(--chart-2)]' },
  { name: 'Dilan', tone: '[--tone:var(--chart-3)]' },
]

/** Row and length are in hours from 9:00. Listed in the order they get booked. */
const visits = [
  { column: 0, row: 0, length: 1, name: 'Tharindu', service: 'Haircut' },
  { column: 1, row: 1, length: 2, name: 'Meera', service: 'Full colour' },
  { column: 2, row: 2, length: 1, name: 'Arjun', service: 'Beard trim' },
  { column: 0, row: 3, length: 1, name: 'Kavya', service: 'Blow-dry' },
  { column: 1, row: 4, length: 1, name: 'Zainab', service: 'Haircut' },
  { column: 2, row: 4, length: 1, name: 'Roshan', service: 'Haircut' },
  { column: 0, row: 5, length: 1, name: 'Ishara', service: 'Haircut' },
]

const START = 2

/** A decorative day filling up, one booking at a time. It plays once. */
export function LiveDay() {
  const still = useReducedMotion() ?? false
  const [count, setCount] = useState(START)
  const shown = still ? visits.length : count

  useEffect(() => {
    if (still || count >= visits.length) return
    const timer = setTimeout(() => {
      setCount(count + 1)
    }, 1100)
    return () => {
      clearTimeout(timer)
    }
  }, [count, still])

  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-xl border bg-surface text-left shadow-overlay select-none"
    >
      <div className="grid grid-cols-[3.25rem_repeat(3,1fr)] border-b">
        <span />
        {columns.map((column) => (
          <span key={column.name} className="border-l px-3 py-3 text-sm font-semibold">
            {column.name}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-[3.25rem_repeat(3,1fr)] grid-rows-[repeat(6,3.75rem)]">
        {hours.map((hour, row) => (
          <span
            key={hour}
            style={{ gridRow: row + 1, gridColumn: 1 }}
            className="pt-1.5 pr-2 text-right text-xs text-muted-foreground tabular-nums"
          >
            {hour}
          </span>
        ))}
        {hours.flatMap((hour, row) =>
          columns.map((column, index) => (
            <span
              key={`${hour}-${column.name}`}
              style={{ gridRow: row + 1, gridColumn: index + 2 }}
              className={cn('border-l', row > 0 && 'border-t')}
            />
          )),
        )}
        {visits.slice(0, shown).map((visit, index) => (
          <motion.span
            key={visit.name}
            initial={still || index < START ? false : { opacity: 0, scale: 0.85, y: -14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            style={{
              gridColumn: visit.column + 2,
              gridRow: `${visit.row + 1} / span ${visit.length}`,
            }}
            className={cn(
              'm-1 overflow-hidden rounded-sm border-l-3 booking-tone px-2 py-1.5 text-xs',
              columns[visit.column]?.tone,
            )}
          >
            <span className="block truncate font-semibold">{visit.name}</span>
            <span className="block truncate text-muted-foreground">{visit.service}</span>
          </motion.span>
        ))}
      </div>
    </div>
  )
}
