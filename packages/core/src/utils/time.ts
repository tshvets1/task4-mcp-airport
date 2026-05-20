export function addMinutes(
  date: Date,
  minutes: number,
): Date {
  return new Date(
    date.getTime() + minutes * 60 * 1000,
  )
}

export function overlaps(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date,
): boolean {
  return (
    startA < endB &&
    endA > startB
  )
}

export function maxDate(
  dates: Date[],
): Date {
  return new Date(
    Math.max(
      ...dates.map((d) => d.getTime()),
    ),
  )
}
