/** "3 Oct", from epoch milliseconds. */
export const dayAndMonth = (time: number, timeZone: string): string =>
  new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone })
