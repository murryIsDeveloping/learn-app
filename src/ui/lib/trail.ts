/** Places on the winding path of a module. */

/** All of it has to fit in this width, which is that of the smallest phones. */
export const TRAIL_WIDTH = 320
export const BOBBIN_SIZE = 74
/** From the middle of a lamp to Bobbin beside it. */
const BESIDE = 42

/**
 * Where Bobbin sits, from the middle of the current lamp: on the side without the title. Close to the
 * edge there is no room beside the lamp, so then it is below, in the corner.
 */
export function placeBobbin(x: number, isBoss: boolean): { left: number; top: number } {
  if (isBoss) return { left: -144, top: -30 }
  const isRight = x > TRAIL_WIDTH / 2
  const left = isRight ? BESIDE : -BESIDE - BOBBIN_SIZE + 4
  const edge = isRight ? TRAIL_WIDTH - BOBBIN_SIZE - x : -x
  return (isRight ? left <= edge : left >= edge) ? { left, top: -40 } : { left: edge, top: 34 }
}
