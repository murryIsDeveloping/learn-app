import { describe, expect, it } from 'vitest'
import { fitStyle, isTableRow, MAX_FIT, MAX_TABLE, splitIndent } from './fit.ts'

describe('fitStyle', () => {
  it('counts the longest line that can fit, without spaces at its end', () => {
    expect(fitStyle(['abc   ', 'ab'])).toEqual({ '--chars': 3 })
    expect(fitStyle(['x'.repeat(MAX_FIT), 'abc'])).toEqual({ '--chars': MAX_FIT })
  })
  it('ignores lines that wrap anyway, so the rest keeps its normal letters', () => {
    expect(fitStyle(['x'.repeat(MAX_FIT + 1), 'abc'])).toEqual({ '--chars': 3 })
    expect(fitStyle([])).toEqual({ '--chars': 1 })
  })
  it('goes further for columns', () => {
    const row = `id  ${'x'.repeat(MAX_TABLE - 4)}`
    expect(fitStyle([row])).toEqual({ '--chars': MAX_TABLE })
    expect(fitStyle([`${row}x`])).toEqual({ '--chars': 1 })
  })
})

it('knows a table row by its columns', () => {
  expect(['id   name', 'id | name', 'id\tname'].map(isTableRow)).toEqual([true, true, true])
  expect(['one name', '   indented', '', 'a || b'].map(isTableRow)).toEqual([false, false, false, false])
})

it('takes the indent off a line', () => {
  expect(splitIndent('    return x')).toEqual({ text: 'return x', style: { '--indent': '4ch' } })
  // Spaces at the end are not indent.
  expect(splitIndent('  a   ')).toEqual({ text: 'a   ', style: { '--indent': '2ch' } })
  expect(splitIndent('')).toEqual({ text: '', style: { '--indent': '0ch' } })
})
