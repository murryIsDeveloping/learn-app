/** "/repo", "repo/" and "/repo/" all become "/repo/". Nothing becomes "/". */
export function normaliseBase(path: string | undefined): string {
  const inner = (path ?? '').trim().replace(/^\/+|\/+$/g, '')
  return inner === '' ? '/' : `/${inner}/`
}
