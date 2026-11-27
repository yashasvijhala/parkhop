import {
  DEFAULT_STAY_MINUTES,
  START_STEP_MINUTES
} from '@parkhop/core/constants'

/** The next quarter hour from now. */
export function nextStart(now = new Date()) {
  const step = START_STEP_MINUTES * 60 * 1000
  return new Date(Math.ceil(now.getTime() / step) * step)
}

/** A stay from `start` lasting `minutes`. */
export function stayFrom(start: Date, minutes = DEFAULT_STAY_MINUTES) {
  return { start, end: new Date(start.getTime() + minutes * 60 * 1000) }
}

/** "Today", "Tomorrow", or "Wed 2 Dec" in your own time zone. */
export function dayName(date: Date, now = new Date()) {
  const key = (d: Date) => d.toDateString()
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (key(date) === key(now)) return 'Today'
  if (key(date) === key(tomorrow)) return 'Tomorrow'
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  })
}

/** "9:30 am" in your own time zone. */
export function clockTime(date: Date) {
  return date
    .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    .toLowerCase()
}
