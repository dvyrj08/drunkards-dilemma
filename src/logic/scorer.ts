import type { Brand, Answers, RankedBrand } from '../types'
import brandsRaw from '../data/brands.json'

const brands = brandsRaw as Brand[]

/*
 * Scoring, rebuilt from real drinking data (see the research doc, Dec 2026):
 * - Occasion, place, weather and mood boost the drink types people actually reach for
 *   in that situation (Morning Consult 2026, Holmes et al. 2023, BMJ Open 2017,
 *   YouGov 2026, Numerator, CGA by NIQ).
 * - Flavor, strength, budget and mixer are the person's taste: flavor matches real
 *   tasting notes, strength follows ABV, budget follows price tier, mixer filters.
 * - A small popularity bonus from LCBO sales stops niche bottles winning on ties,
 *   and a small random nudge rotates near-ties.
 */

// ── Drink types ───────────────────────────────────────────────────────────────

type DrinkKey =
  | 'whisky' | 'vodka' | 'gin' | 'rum' | 'tequila' | 'mezcal' | 'liqueur' | 'beer' | 'cider'
  | 'spritz' | 'cream' | 'lightRum' | 'spicedRum' | 'sipping' | 'jager'

const GROUP: Record<Brand['category'], DrinkKey> = {
  whiskey: 'whisky', tennessee: 'whisky', bourbon: 'whisky', scotch: 'whisky',
  vodka: 'vodka', gin: 'gin', rum: 'rum', tequila: 'tequila', mezcal: 'mezcal',
  liqueur: 'liqueur', beer: 'beer', cider: 'cider',
}

// Extra tags for specific bottles, on top of their category
const EXTRA_TAGS: Record<string, DrinkKey[]> = {
  'aperol': ['spritz'],
  'campari': ['spritz'],
  'baileys': ['cream'],
  'kahlua': ['cream'],
  'bacardi-superior': ['lightRum'],
  'malibu': ['lightRum'],
  'captain-morgan-spiced': ['spicedRum'],
  'kraken-black-spiced': ['spicedRum'],
  'jagermeister': ['jager'],
  'woodford-reserve': ['sipping'],
  'glenfiddich-12': ['sipping'],
  'macallan-12': ['sipping'],
  'laphroaig-10': ['sipping'],
  'high-west-double-rye': ['sipping'],
  'casamigos-anejo': ['sipping'],
  'diplomatico-reserva': ['sipping'],
  'herradura-reposado': ['sipping'],
}

function tagsOf(b: Brand): DrinkKey[] {
  return [GROUP[b.category], ...(EXTRA_TAGS[b.id] ?? [])]
}

// LCBO spirits sales share (Q2 FY25-26) and Statistics Canada category share, scaled 0–1
const POPULARITY: Record<DrinkKey, number> = {
  whisky: 1, beer: 0.8, vodka: 0.75, liqueur: 0.4, cider: 0.4, rum: 0.35, tequila: 0.35,
  gin: 0.2, mezcal: 0.1,
  spritz: 0, cream: 0, lightRum: 0, spicedRum: 0, sipping: 0, jager: 0,
}
// LCBO top sellers by net sales, Jun–Oct 2025
const TOP_SELLERS = new Set(['smirnoff', 'crown-royal', 'captain-morgan-spiced', 'absolut', 'corona-extra', 'heineken'])

// ── Situation boosts: +2 strong fit, +1 good fit, −1 poor fit ────────────────

type Boost = Partial<Record<DrinkKey, number>>

const OCCASION: Record<string, Boost> = {
  'house party': { vodka: 2, beer: 2, tequila: 1, rum: 1 },
  'pre-game':    { vodka: 2, tequila: 2, jager: 2, beer: 1, rum: 1 },
  'game night':  { beer: 2, whisky: 1, rum: 1 },
  'solo unwind': { beer: 2, whisky: 2, sipping: 2, cider: 1, cream: 1, gin: 1 },
  'date night':  { gin: 2, spritz: 2, sipping: 2, vodka: 1, whisky: 1, tequila: 1, rum: 1, liqueur: 1, beer: -1, cider: -1, jager: -1 },
  'celebration': { tequila: 2, spritz: 2, vodka: 1, liqueur: 1, rum: 1 },
}

const PLACE: Record<string, Boost> = {
  'home':           { beer: 2, whisky: 1, cider: 1, rum: 1, cream: 1 },
  'bar':            { tequila: 2, whisky: 2, vodka: 1, beer: 1, gin: 1 },
  'club':           { vodka: 2, tequila: 2, jager: 1, rum: 1 },
  'restaurant':     { spritz: 2, gin: 2, sipping: 1, tequila: 1 },
  "friend's place": { beer: 2, vodka: 2, rum: 1, cider: 1 },
  'outdoors':       { beer: 2, cider: 2, tequila: 1, lightRum: 1, spritz: 1, cream: -1, sipping: -1 },
}

const WEATHER: Record<string, Boost> = {
  'hot':   { beer: 2, spritz: 2, vodka: 2, lightRum: 2, cider: 2, tequila: 1, gin: 1, cream: -1, sipping: -1, whisky: -1 },
  'warm':  { spritz: 2, beer: 2, vodka: 1, tequila: 1, gin: 1, rum: 1, cider: 1 },
  'cool':  { whisky: 1, rum: 1, liqueur: 1 },
  'rainy': { whisky: 1, rum: 1, liqueur: 1 },
  'cold':  { whisky: 2, cream: 2, spicedRum: 1, liqueur: 1, sipping: 1 },
  'snowy': { whisky: 2, cream: 2, spicedRum: 1, liqueur: 1, sipping: 1 },
  'any':   {},
}

const MOOD: Record<string, Boost> = {
  'chill':       { beer: 2, sipping: 1, cider: 1 },
  'melancholy':  { beer: 2, whisky: 1, cream: 1 },
  'savage':      { tequila: 2, mezcal: 2, jager: 2, vodka: 1 },
  'spicy':       { tequila: 2, mezcal: 2, spicedRum: 1, vodka: 1 },
  'adventurous': { mezcal: 2, tequila: 2, gin: 1, jager: 1 },
  'radiant':     { spritz: 2, vodka: 1, tequila: 1, gin: 1, lightRum: 1 },
  'classy':      { gin: 2, sipping: 2, whisky: 1, spritz: 1, tequila: 1 },
}

const WEIGHT = { occasion: 1.5, place: 1, weather: 1, mood: 1 }

// Best positive fit plus worst negative fit, so stacked tags don't double count
function boostFor(b: Brand, table: Boost | undefined): number {
  if (!table) return 0
  const vals = tagsOf(b).map(t => table[t]).filter((v): v is number => v !== undefined)
  if (!vals.length) return 0
  const pos = Math.max(0, ...vals)
  const neg = Math.min(0, ...vals)
  return pos + neg
}

// ── Taste ────────────────────────────────────────────────────────────────────

// Each flavor answer, as the words that appear in real tasting notes
const FLAVOR_WORDS: Record<string, string[]> = {
  'crisp/clean':      ['crisp', 'clean', 'neutral', 'light', 'dry', 'fresh', 'silky', 'cucumber'],
  'citrusy':          ['citrus', 'orange', 'orange peel', 'zesty', 'citrus-friendly', 'lemon', 'grapefruit'],
  'sweet':            ['sweet', 'caramel', 'toffee', 'cream', 'creamy', 'chocolate', 'cocoa', 'coconut', 'corn sweetness', 'almond', 'tropical fruit', 'coffee'],
  'smoky':            ['smoke', 'peat smoke', 'iodine', 'seaweed', 'roasty'],
  'herbal/botanical': ['herbal', 'botanical', 'juniper', 'juniper-forward', 'floral', 'rose', 'tea', 'mint', 'bitter', 'bitter-sweet', 'cucumber'],
  'malty':            ['malty', 'bready', 'roasty'],
  'oaky/vanilla':     ['oak', 'light oak', 'rich oak', 'vanilla', 'sherry', 'toffee', 'caramel'],
  'spicy':            ['spice', 'pepper', 'rye spice', 'baking spice', 'light spice'],
}

function flavorPoints(b: Brand, flavor: string): number {
  const words = FLAVOR_WORDS[flavor] ?? []
  const hits = b.flavorNotes.filter(n => words.includes(n.toLowerCase())).length
  return hits >= 2 ? 3.5 : hits === 1 ? 2.5 : 0
}

// Strength follows the bottle's ABV, not a hand-set label
function strengthPoints(b: Brand, strength: string): number {
  const abv = b.abv
  if (strength === 'light')  return abv <= 25 ? 3 : abv <= 38 ? 1.5 : abv <= 41 ? 0.5 : -1
  if (strength === 'medium') return abv <= 25 ? -1 : abv <= 41 ? 2.5 : abv <= 45 ? 1.5 : 0
  if (strength === 'strong') return abv >= 45 ? 3 : abv > 41 ? 2 : abv >= 38 ? 1 : abv <= 25 ? -2 : 0
  return 0
}

const TIERS = ['budget', 'mid', 'premium'] as const
function budgetPoints(b: Brand, budget: string): number {
  const gap = Math.abs(TIERS.indexOf(b.priceTier) - TIERS.indexOf(budget as typeof TIERS[number]))
  return gap === 0 ? 2.5 : gap === 1 ? 0.5 : -2
}

const mixerBuckets: Record<string, string[]> = {
  bubbly: ['soda water', 'tonic', 'lemon-lime soda', 'ginger ale', 'ginger beer', 'prosecco', 'cream soda', 'energy drink', 'coconut water'],
  citrus: ['lime juice', 'lemonade', 'orange juice', 'grapefruit soda', 'cranberry juice', 'sour mix', 'pineapple juice', 'apple juice'],
  cola:   ['cola', 'cream soda'],
  tonic:  ['tonic'],
  ginger: ['ginger ale', 'ginger beer'],
  none:   ['none', 'bitters', 'coffee', 'hot chocolate', 'milk', 'cream'],
}

function fitsMixer(b: Brand, mixerMood: string): boolean {
  if (mixerMood === 'none') return true // anything can be had neat or on the rocks
  const allowed = mixerBuckets[mixerMood] ?? []
  return b.mixers.some(m => allowed.includes(m))
}

// "No mixer" suits sippers, not neutral vodka
function neatPoints(b: Brand): number {
  const tags = tagsOf(b)
  if (tags.some(t => t === 'sipping' || t === 'whisky' || t === 'mezcal' || t === 'cream' || t === 'beer')) return 2
  if (tags.includes('vodka')) return -1
  return 0
}

// ── Scoring one bottle ───────────────────────────────────────────────────────

type ReasonDim = 'occasion' | 'place' | 'weather' | 'mood' | 'flavor' | 'strength' | 'budget' | 'mixer'
export type Reason = { dim: ReasonDim; points: number }

export function scoreOne(b: Brand, a: Answers): { score: number; maxScore: number; reasons: Reason[] } {
  let score = 0
  let maxScore = 0
  const reasons: Reason[] = []
  const add = (dim: ReasonDim, points: number, max: number) => {
    score += points
    maxScore += max
    if (points > 0) reasons.push({ dim, points })
  }

  if (a.occasion) add('occasion', boostFor(b, OCCASION[a.occasion]) * WEIGHT.occasion, 2 * WEIGHT.occasion)
  if (a.place)    add('place', boostFor(b, PLACE[a.place]) * WEIGHT.place, 2 * WEIGHT.place)
  if (a.weather && a.weather !== 'any') add('weather', boostFor(b, WEATHER[a.weather]) * WEIGHT.weather, 2 * WEIGHT.weather)
  if (a.mood)     add('mood', boostFor(b, MOOD[a.mood]) * WEIGHT.mood, 2 * WEIGHT.mood)
  if (a.flavor)   add('flavor', flavorPoints(b, a.flavor), 3.5)
  if (a.strength) add('strength', strengthPoints(b, a.strength), 3)
  if (a.budget)   add('budget', budgetPoints(b, a.budget), 2.5)
  if (a.mixerMood) {
    if (a.mixerMood === 'none') add('mixer', neatPoints(b), 2)
    else if (fitsMixer(b, a.mixerMood)) reasons.push({ dim: 'mixer', points: 0.1 })
  }

  return { score, maxScore, reasons }
}

function popularity(b: Brand): number {
  const base = Math.max(...tagsOf(b).map(t => POPULARITY[t]))
  return base + (TOP_SELLERS.has(b.id) ? 0.3 : 0)
}

// ── Ranking ──────────────────────────────────────────────────────────────────

export type ScoreResult = {
  winner?: Brand
  mixer: string
  alts: Brand[]
  confidence: number // 0–100: how much of what was asked the winner matches
  ranked: RankedBrand[]
}

function rndFrom<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)] }

export function pickMixer(winner: Brand | undefined, answers: Answers): string {
  if (!winner?.mixers.length) return 'soda water'
  if (answers.mixerMood) {
    const allowed = mixerBuckets[answers.mixerMood] ?? []
    const matching = winner.mixers.filter(m => allowed.includes(m))
    return matching.length ? rndFrom(matching) : winner.mixers[0]
  }
  return rndFrom(winner.mixers)
}

function hasAnswers(a: Answers): boolean {
  return Object.values(a).some(v => v !== undefined && v !== '')
}

export function scoreBrands(answers: Answers): ScoreResult {
  // The chosen mixer is a filter; if nothing fits, fall back to every bottle
  let pool = answers.mixerMood ? brands.filter(b => fitsMixer(b, answers.mixerMood!)) : brands
  if (!pool.length) pool = brands
  const poolIds = new Set(pool.map(b => b.id))

  let scored: (RankedBrand & { match: number })[]

  if (!hasAnswers(answers)) {
    // Skipped quiz: a fair shuffle, so every session is different
    scored = brands.map(b => ({ brand: b, score: 0, maxScore: 0, match: 0 }))
    for (let i = scored.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [scored[i], scored[j]] = [scored[j], scored[i]]
    }
  } else {
    scored = brands.map(b => {
      const { score, maxScore } = scoreOne(b, answers)
      const total = score + popularity(b) + Math.random() * 0.5 - (poolIds.has(b.id) ? 0 : 100)
      return { brand: b, score: total, maxScore, match: maxScore ? score / maxScore : 0 }
    })
    scored.sort((x, y) => y.score - x.score)
  }

  const top = scored[0]
  const winner = top?.brand
  const confidence = top ? Math.max(0, Math.min(100, Math.round(top.match * 100))) : 0
  const mixer = pickMixer(winner, answers)

  // Category-diverse alts: prefer different categories first, fill from top scores
  const candidates = scored.slice(1, 8)
  const alts: Brand[] = []
  const usedCats = new Set([winner?.category])
  for (const c of candidates) {
    if (alts.length >= 2) break
    if (!usedCats.has(c.brand.category)) { alts.push(c.brand); usedCats.add(c.brand.category) }
  }
  for (const c of candidates) {
    if (alts.length >= 2) break
    if (!alts.includes(c.brand)) alts.push(c.brand)
  }

  return { winner, mixer, alts, confidence, ranked: scored.map(({ brand, score, maxScore }) => ({ brand, score, maxScore })) }
}

// ── Explanation line: only says what actually matched ────────────────────────

function rnd<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)] }

const SITUATION_PHRASE: Record<string, Record<string, string>> = {
  occasion: {
    'solo unwind': 'a quiet night in', 'date night': 'date night', 'house party': 'a house party',
    'game night': 'game night', 'celebration': 'a celebration', 'pre-game': 'the pre-game',
  },
  place: {
    'home': 'a night at home', 'bar': 'the bar', 'club': 'the club', 'restaurant': 'dinner out',
    "friend's place": "a friend's place", 'outdoors': 'being outside',
  },
  weather: {
    'hot': 'hot weather', 'warm': 'warm weather', 'cool': 'cool weather', 'cold': 'a cold night',
    'rainy': 'a rainy night', 'snowy': 'a snowy night',
  },
  mood: {
    'radiant': 'a radiant mood', 'chill': 'a chill mood', 'spicy': 'a spicy mood', 'savage': 'savage energy',
    'classy': 'a classy mood', 'adventurous': 'an adventurous mood', 'melancholy': 'a melancholy mood',
  },
}

const TASTE_PHRASE: Record<string, Record<string, string>> = {
  flavor: {
    'crisp/clean': 'crisp and clean', 'citrusy': 'citrusy', 'sweet': 'on the sweet side', 'smoky': 'smoky',
    'herbal/botanical': 'herbal', 'malty': 'malty', 'oaky/vanilla': 'all oak and vanilla', 'spicy': 'spicy',
  },
  strength: { light: 'light', medium: 'a medium-strength pour', strong: 'strong' },
  budget: { budget: 'easy on the wallet', mid: 'mid-priced', premium: 'proper premium' },
  mixer: {
    bubbly: 'good with bubbles', citrus: 'good with citrus', cola: 'good with cola', tonic: 'good with tonic',
    ginger: 'good with ginger', none: 'good with no mixer at all',
  },
}

function joinAnd(parts: string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const SKIP_LINES = (name: string) => [
  `No questions asked. No regrets.`,
  `The universe pointed at ${name}. Who are we to argue.`,
  `Blind pick. Bold choice.`,
  `You let fate decide. Fate said ${name}.`,
  `Zero answers, one result. ${name}.`,
  `Sometimes you just close your eyes and point. This is what that looks like.`,
  `${name}. No data. Pure instinct.`,
  `Pure chaos theory. The answer is ${name}.`,
]

export function wittyRationale(ans: Answers, brand: Brand): string {
  const name = brand.displayName
  if (!hasAnswers(ans)) return rnd(SKIP_LINES(name))

  const answerFor = (dim: ReasonDim) => (ans as Record<string, string | undefined>)[dim === 'mixer' ? 'mixerMood' : dim] ?? ''
  const { reasons } = scoreOne(brand, ans)
  const byPoints = [...reasons].sort((x, y) => y.points - x.points)
  const situation = byPoints
    .filter(r => r.dim in SITUATION_PHRASE)
    .slice(0, 2)
    .map(r => SITUATION_PHRASE[r.dim][answerFor(r.dim)])
    .filter(Boolean)
  const taste = byPoints
    .filter(r => r.dim in TASTE_PHRASE)
    .slice(0, 2)
    .map(r => TASTE_PHRASE[r.dim][answerFor(r.dim)])
    .filter(Boolean)

  let line: string
  if (situation.length && taste.length) {
    line = rnd([
      `${name} fits ${joinAnd(situation)}, and it's ${joinAnd(taste)}.`,
      `Made for ${joinAnd(situation)}. ${name} is ${joinAnd(taste)} too.`,
      `${capFirst(joinAnd(situation))} ${situation.length > 1 ? 'call' : 'calls'} for ${name}, and it's ${joinAnd(taste)}.`,
    ])
  } else if (situation.length) {
    line = rnd([
      `${name} fits ${joinAnd(situation)}.`,
      `Made for ${joinAnd(situation)}: ${name}.`,
      `${capFirst(joinAnd(situation))} ${situation.length > 1 ? 'call' : 'calls'} for ${name}.`,
    ])
  } else if (taste.length) {
    line = rnd([
      `${name} is ${joinAnd(taste)}, which is what you asked for.`,
      `${name} is ${joinAnd(taste)}. Exactly what you asked for.`,
    ])
  } else {
    return rnd([
      `Wildcard: ${name} doesn't match much of what you said, but it's a solid bottle.`,
      `Off-script pick. ${name} is a change of pace from your answers.`,
    ])
  }

  if (TOP_SELLERS.has(brand.id) && Math.random() < 0.5) {
    line += ` It's one of Ontario's best sellers for a reason.`
  }
  return line
}
