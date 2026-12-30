import { Icon } from '../../components/Icon.tsx'
import { Pot, Stand, Stone } from './Pot.tsx'
import { choose, isOut, isUnlocked, SHELF, type Display, type ShelfItem } from './shelf.ts'
import { disc } from '../../lib/shapes.ts'

const MOSS = [-22, -8, 7, 21].map((x, index) => disc(x, 6, 9 + (index % 2) * 3)).join('')

function ItemPicture({ item }: { item: ShelfItem }) {
  return (
    <svg className="shelf-picture" viewBox="-42 -22 84 56" width="72" height="48" aria-hidden="true">
      {item.kind === 'pot' && <Pot pot={item.id} width={item.id === 'clay' ? 46 : 72} />}
      {item.kind === 'stand' && <Stand stand={item.id} width={78} />}
      {item.kind === 'moss' && <g transform="translate(0 6)"><path className="moss" d={MOSS} /><path className="moss-blades" d="M-24 0l2-4M-10-2l2-4M6 0l2-4M20-2l2-4" /></g>}
      {item.kind === 'stone' && <g transform="translate(-20 20) scale(1.4)"><Stone /></g>}
    </svg>
  )
}

/** What the levels brought. Tapping puts something out or away. */
export function TreeShelf({ level, display, onChange }: { level: number; display: Display; onChange: (display: Display) => void }) {
  return (
    <ul className="shelf-items">
      {SHELF.map((item) => {
        const isOpen = isUnlocked(item, level)
        return (
          <li key={item.id}>
            <button type="button" className={isOpen ? '' : 'is-locked'} disabled={!isOpen} aria-pressed={isOpen && isOut(item, display)} onClick={() => onChange(choose(item, display))}>
              <ItemPicture item={item} />
              <span>{isOpen ? item.name : <><Icon name="lock" size={13} />Level {item.level}<span className="sr-only">: {item.name}</span></>}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** The numbers under the tree. */
export function TreeFacts({ sprigs, shaped, since }: { sprigs: number; shaped: number; /** Already written out, such as "3 Oct". */ since: string }) {
  return (
    <dl className="stats tree-facts">
      <div><dt>Sprigs</dt><dd>{sprigs}</dd></div>
      <div><dt>Units shaped</dt><dd>{shaped}</dd></div>
      <div><dt>Growing since</dt><dd>{since}</dd></div>
    </dl>
  )
}
