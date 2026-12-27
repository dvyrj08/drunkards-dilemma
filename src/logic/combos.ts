// Some answers rule others out. Later questions only offer options that fit
// what was already picked. A skipped answer rules nothing out.

type A = Partial<Record<'mood' | 'place' | 'occasion' | 'weather', string>>

// The only clash: you can't unwind solo at a friend's place.
const OCCASIONS_RULED_OUT_BY_PLACE: Record<string, readonly string[]> = {
  "friend's place": ['solo unwind'],
}

export function fits(key: string, option: string, answers: A): boolean {
  if (key === 'occasion') {
    const out = answers.place ? OCCASIONS_RULED_OUT_BY_PLACE[answers.place] : undefined
    if (out && out.includes(option)) return false
  }
  return true
}

export function optionsFor(key: string, all: readonly string[], answers: A): string[] {
  return all.filter(o => fits(key, o, answers))
}

// After an earlier answer changes, drop later answers it rules out.
export function dropContradictions<T extends A>(answers: T): T {
  const next = { ...answers }
  if (next.occasion && !fits('occasion', next.occasion, next)) next.occasion = undefined
  return next
}
