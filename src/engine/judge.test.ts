import trial from '../ui/speech/trial/trial.json'
import { describe, expect, it } from 'vitest'
import { JUDGE, judge, plainSpeech, type Judged } from './judge.ts'

const station: Judged = {
  lang: 'ja-JP', say: 'Eki wa doko desu ka', text: '駅はどこですか。',
  parts: [{ say: 'eki wa', accept: ['駅', 'えき'] }, { say: 'doko', accept: ['どこ', '何処'] }, { say: 'desu ka', accept: ['ですか'] }],
}
const coffee: Judged = {
  lang: 'ja-JP', say: 'Ashita, tomodachi to kōhī o nomimasu', text: '明日、友達とコーヒーを飲みます。',
  parts: [
    { say: 'ashita', accept: ['明日', 'あした'] }, { say: 'tomodachi to', accept: ['友達と', 'ともだちと'] },
    { say: 'kōhī', accept: ['コーヒー', '珈琲'] }, { say: 'nomimasu', accept: ['飲みます', 'のみます'] },
  ],
}
const short = ({ kind, parts, also, guess }: ReturnType<typeof judge>) =>
  [kind, parts.map((part) => (part.isHeard ? '+' : '-')).join(''), ...(also.length > 0 ? [also.join('|')] : []), guess].join(' ')
const says = (phrase: Judged, ...guesses: string[]) => short(judge(phrase, guesses))

describe('the same sounds, written differently', () => {
  it.each([
    ['駅はどこですか', 'as in the phrase'],
    ['えき は どこ ですか？', 'in kana, with spaces and a sign'],
    ['エキはドコデスカ', 'in katakana'],
    ['ｴｷはﾄﾞｺですか', 'in half width'],
    ['駅どこですか', 'without the small word'],
    ['駅は何処ですか', 'with a rare spelling that is listed'],
  ])('accepts %s, %s', (heard) => expect(says(station, heard)).toBe('understood +++ 1'))
  it('makes texts comparable', () => {
    expect(plainSpeech(' コーヒー、2杯！ ', 'ja-JP')).toBe('こーひー2杯')
    expect(plainSpeech('ＯＫ, ¿Qué tal?', 'ja-JP')).toBe('okquétal')
    expect(plainSpeech('ァヶヴ', 'ja-JP')).toBe('ぁゖゔ')
    expect(plainSpeech('。！ ', 'ja-JP')).toBe('')
  })
  it('keeps long and short vowels, and doubled letters, apart', () => {
    const beer: Judged = { lang: 'ja-JP', say: 'bīru', text: 'ビール' }
    expect(says(beer, 'びーる')).toBe('understood + 1')
    expect(says(beer, 'ビル')).toBe('other - 0')
    expect(says({ lang: 'ja-JP', say: 'kitte', text: '切手', parts: [{ say: 'kitte', accept: ['切手', 'きって'] }] }, 'きて')).toBe('other - 0')
  })
})

describe('what is wrong', () => {
  it('names the parts that were heard and those that were not', () => {
    expect(judge(station, ['駅は何ですか'])).toEqual({
      kind: 'partly', guess: 1, also: [],
      parts: [{ say: 'eki wa', isHeard: true }, { say: 'doko', isHeard: false }, { say: 'desu ka', isHeard: true }],
    })
    expect(says(station, '駅はどこです')).toBe('partly ++- 1')
    expect(says(station, 'こんにちは')).toBe('other --- 0')
    expect(says(coffee, '明日友達とコーヒーを飲みません')).toBe('partly +++- 1')
    expect(says(coffee, '明日友達とお茶を飲みます')).toBe('partly ++-+ 1')
  })
  it('needs an answer to judge', () => {
    expect(says(station)).toBe('other --- 0')
    expect(says(station, '', '  ')).toBe('other --- 0')
  })
  it('never counts a spelling that is only a sign', () => {
    expect(says({ lang: 'ja-JP', say: 'x', text: '。' }, '駅', '')).toBe('other - 0')
  })
  it('does not use the same sounds for two parts', () => {
    const twice: Judged = { lang: 'ja-JP', say: 'dōmo dōmo', text: 'どうもどうも', parts: [{ say: 'dōmo', accept: ['どうも'] }, { say: 'dōmo', accept: ['どうも'] }] }
    expect(says(twice, 'どうもどうも')).toBe('understood ++ 1')
    expect(says(twice, 'どうも')).toBe('partly +- 1')
  })
  it('finds the most parts when one spelling is inside another', () => {
    const phrase: Judged = { lang: 'ja-JP', say: 'a b', text: 'ababc', parts: [{ say: 'a', accept: ['abab', 'ab'] }, { say: 'b', accept: ['abc'] }] }
    expect(says(phrase, 'ababc')).toBe('understood ++ 1')
  })
})

describe('the order of the parts', () => {
  it('matters', () => {
    expect(says(station, 'どこですか駅は')).toBe('partly -++ 1')
    expect(says(coffee, 'コーヒーを明日友達と飲みます')).toBe('partly ++-+ 1')
  })
  it('may be another one that the author lists', () => {
    const free: Judged = { ...coffee, orders: [[2, 1, 3, 4], [3, 1, 2, 4]] }
    expect(says(free, '明日友達とコーヒーを飲みます')).toBe('understood ++++ 1')
    expect(says(free, '友達と明日コーヒーを飲みます')).toBe('understood ++++ 1')
    expect(says(free, 'コーヒーを明日友達と飲みます')).toBe('understood ++++ 1')
    expect(says(free, '飲みます明日友達とコーヒーを')).toBe('partly +++- 1')
  })
  it('keeps the parts of the result in the order of the phrase', () => {
    expect(judge({ ...coffee, orders: [[2, 1, 3, 4]] }, ['友達と明日お茶を飲みます']).parts.map(({ say, isHeard }) => `${say}:${isHeard}`))
      .toEqual(['ashita:true', 'tomodachi to:true', 'kōhī:false', 'nomimasu:true'])
  })
})

describe('extra speech', () => {
  const yes: Judged = { lang: 'en', say: 'abcdefghij', text: 'abcdefghij' }
  it('may be 30% of the phrase, and no more', () => {
    expect(JUDGE).toEqual({ guesses: 3, extra: 0.3 })
    expect(says(yes, 'abcdefghij123')).toBe('understood + 1')
    expect(says(yes, '12abcdefghij3')).toBe('understood + 1')
    expect(says(yes, 'abcdefghij1234')).toBe('partly + 1')
  })
  it('allows what the phrase itself has besides its parts', () => {
    const loose: Judged = { lang: 'ja-JP', say: 'x', text: 'ab123cd456', parts: [{ say: 'a', accept: ['ab'] }, { say: 'c', accept: ['cd'] }] }
    expect(says(loose, 'ab123cd456789')).toBe('understood ++ 1')
    expect(says(loose, 'ab123cd4567890')).toBe('partly ++ 1')
  })
  it('follows other limits when they are given', () => {
    expect(judge(yes, ['abcdefghij1'], [], { guesses: 1, extra: 0 }).kind).toBe('partly')
    expect(judge(yes, ['x', 'abcdefghij'], [], { guesses: 1, extra: 0 }).kind).toBe('other')
  })
})

describe('several guesses', () => {
  it('counts the first three and says which one it was', () => {
    expect(says(station, 'x', 'y', '駅はどこですか')).toBe('understood +++ 3')
    expect(says(station, 'か', 'き', 'く', '駅はどこですか')).toBe('other --- 0')
  })
  it('prefers one that was understood, then the most parts, then the first', () => {
    expect(says(station, '駅はどこですか、すみません、ありがとう', '駅はどこですか')).toBe('understood +++ 2')
    expect(says(station, '駅', '駅はどこ')).toBe('partly ++- 2')
    expect(says(station, '駅', 'どこ')).toBe('partly +-- 1')
  })
})

describe('what else was heard', () => {
  const drink: Judged = {
    lang: 'ja-JP', say: 'nomimasu', text: '飲みます', parts: [{ say: 'nomimasu', accept: ['飲みます'] }],
    mixUps: [{ say: 'ka (a question)', accept: ['か'] }, { say: 'karai', accept: ['からい'] }, { say: 'tabemasu', accept: ['食べます', 'たべます'] }],
  }
  it('names a small ending that still passes', () => {
    expect(says(drink, '飲みますか')).toBe('understood + ka (a question) 1')
    expect(says(drink, '飲みますね')).toBe('understood + 1')
  })
  it('names what was said instead, the longest word first', () => {
    expect(says(drink, '食べます')).toBe('other - tabemasu 0')
    expect(says(drink, 'からいか')).toBe('other - karai|ka (a question) 0')
  })
  it('does not name a shorter word inside a longer one', () => {
    const phrase: Judged = { ...drink, mixUps: [{ say: 'rai', accept: ['らい'] }, { say: 'karai', accept: ['からい'] }] }
    expect(says(phrase, 'からい')).toBe('other - karai 0')
    expect(says(phrase, 'からいらい')).toBe('other - karai|rai 0')
  })
  it('names words of other phrases, but not when the phrase was understood', () => {
    expect(short(judge(station, ['コーヒーを飲みます'], [coffee]))).toBe('other --- kōhī|nomimasu 0')
    expect(short(judge(station, ['明日駅はどこですか'], [coffee]))).toBe('understood +++ 1')
    expect(short(judge(station, ['明日駅は'], [coffee]))).toBe('partly +-- ashita 1')
  })
  it('never shows what nobody gave letters for', () => {
    expect(JSON.stringify(judge(station, ['猫が好き', '犬'], [coffee]))).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/)
  })
})

it('works for a language with spaces', () => {
  const hola: Judged = { lang: 'es-ES', say: '¿Dónde está la estación?', text: '¿Dónde está la estación?', parts: [{ say: 'dónde está', accept: ['dónde está'] }, { say: 'la estación', accept: ['la estación'] }] }
  expect(says(hola, 'dónde está la estación')).toBe('understood ++ 1')
  expect(says(hola, 'Dónde está la playa')).toBe('partly +- 1')
})

describe('the first seven tries on a phone, with one guess each', () => {
  const [hello, water, thanks] = trial.phrases as unknown as [Judged, Judged, Judged]
  const others = [hello, water, thanks]
  const tried = (phrase: Judged, heard: string) => short(judge(phrase, [heard], others.filter((other) => other !== phrase)))
  it.each([
    [1, hello, 'こんにちは', 'understood + 1'],
    [2, water, 'お水ください', 'understood ++ 1'],
    [3, thanks, 'ありがとうございます', 'understood ++ 1'],
    // Said wrong on purpose. づ sounds like ず, so the water was heard.
    [4, water, 'おみづき さえ', 'partly +- 1'],
    [5, water, 'I need you a CRAY why', 'unclear -- 0'],
    [6, thanks, '水ください', 'other -- kudasai 0'],
    [7, thanks, 'ありがとうございます', 'understood ++ 1'],
  ])('%i', (_, phrase, heard, verdict) => expect(tried(phrase, heard)).toBe(verdict))
})

describe('letters with the same sound', () => {
  it('are the same in their language only', () => {
    expect(plainSpeech('つづく ハナヂ', 'ja')).toBe(plainSpeech('つずく はなじ', 'ja'))
    expect(plainSpeech('つづく', 'ja')).not.toBe(plainSpeech('つすく', 'ja'))
    expect(plainSpeech('づ カ', 'es-ES')).toBe('づカ')
  })
})

describe('an answer in another script', () => {
  const kinds = (lang: string, text: string, ...guesses: string[]) => judge({ lang, say: 'x', text }, guesses).kind
  it('is unclear, not wrong', () => {
    expect(kinds('ja-JP', '水', 'me zoo')).toBe('unclear')
    expect(kinds('ru', 'вода', 'vodka')).toBe('unclear')
    expect(kinds('es-ES', 'agua', '水')).toBe('unclear')
    expect(kinds('ko-KR', '물', 'mool')).toBe('unclear')
  })
  it('needs letters, and none of the language', () => {
    expect(kinds('ja-JP', '水', '123')).toBe('other')
    expect(kinds('ja-JP', '水', 'OK です')).toBe('other')
    expect(kinds('ko-KR', '물', '水')).toBe('other')
    expect(kinds('es-ES', 'agua', 'water')).toBe('other')
    expect(kinds('xx', 'agua', '水')).toBe('other')
  })
  it('counts when an author listed it, and gives way to any better guess', () => {
    expect(judge({ lang: 'ja-JP', say: 'OK', text: 'オッケー', parts: [{ say: 'OK', accept: ['オッケー', 'OK'] }] }, ['ok']).kind).toBe('understood')
    expect(judge({ lang: 'ja-JP', say: 'mizu', text: '水', mixUps: [{ say: 'tea', accept: ['tea'] }] }, ['tea'])).toMatchObject({ kind: 'other', also: ['tea'] })
    expect(kinds('ja-JP', '水', 'me zoo', '猫')).toBe('other')
    expect(kinds('ja-JP', '水', 'me zoo', '水')).toBe('understood')
  })
})
