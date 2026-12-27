// Some answers rule others out: you can't have a solo unwind at a friend's
// place, or a house party at a club. Later questions only offer options that
// fit what was already picked. A skipped answer rules nothing out.

type A = Partial<Record<'mood' | 'place' | 'occasion' | 'weather', string>>

const OCCASIONS_BY_PLACE: Record<string, readonly string[]> = {
  home:             ['solo unwind', 'date night', 'house party', 'game night', 'celebration', 'pre-game'],
  "friend's place": ['house party', 'game night', 'celebration', 'pre-game'],
  bar:              ['solo unwind', 'date night', 'game night', 'celebration', 'pre-game'],
  club:             ['date night', 'celebration'],
  restaurant:       ['solo unwind', 'date night', 'celebration', 'pre-game'],
  outdoors:         ['solo unwind', 'date night', 'house party', 'game night', 'celebration', 'pre-game'],
}

// Moods that don't fit an occasion.
const OCCASIONS_RULED_OUT_BY_MOOD: Record<string, readonly string[]> = {
  melancholy: ['celebration'],
}

export function fits(key: string, option: string, answers: A): boolean {
  if (key === 'occasion') {
    const byPlace = answers.place ? OCCASIONS_BY_PLACE[answers.place] : undefined
    if (byPlace && !byPlace.includes(option)) return false
    const out = answers.mood ? OCCASIONS_RULED_OUT_BY_MOOD[answers.mood] : undefined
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
