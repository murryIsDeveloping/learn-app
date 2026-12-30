/** Days without a lesson or review after which a scene rests. Nothing is lost. */
export const DAYS_UNTIL_REST = 7
export const isResting = (daysAway: number): boolean => daysAway > DAYS_UNTIL_REST
