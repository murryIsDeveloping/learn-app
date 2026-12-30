import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { toHash } from '../lib/router.ts'
import { useHere, useWorld } from '../lib/world.ts'

export function GlossaryScreen() {
  const { modules, scene: { Guide } } = useWorld()
  const here = useHere()
  const entries = useMemo(
    () => modules
      .flatMap((module) => module.glossary.map((entry) => ({ ...entry, module })))
      .toSorted((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' })),
    [modules],
  )
  const [query, setQuery] = useState('')
  const wanted = query.trim().toLowerCase()
  const found = entries.filter(
    (entry) => entry.term.toLowerCase().includes(wanted) || entry.definition.toLowerCase().includes(wanted),
  )
  return (
    <main className="page glossary">
      <a className="back-link" href={toHash(here({ screen: 'profile' }))}><Icon name="back" size={20} />You</a>
      <h1 className="page-title">Glossary</h1>
      <label className="search">
        <span>Find a term</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
      </label>
      <p className="glossary-count" role="status">{found.length} {found.length === 1 ? 'term' : 'terms'}</p>
      {found.length === 0 ? (
        <div className="empty"><Guide mood="think" size={110} /><p>Nothing by that name. Try a shorter word.</p></div>
      ) : (
        <dl className="terms">
          {found.map((entry) => (
            <div key={`${entry.module.id}/${entry.term}`} className={`mod-${entry.module.color}`}>
              <dt>{entry.term}</dt>
              <dd><RichText text={entry.definition} /></dd>
              <dd className="term-module">{entry.module.title}</dd>
            </div>
          ))}
        </dl>
      )}
    </main>
  )
}
