import type { Brand, Answers, RankedBrand } from '../types'
import brandsRaw from '../data/brands.json'

const brands = brandsRaw as Brand[]

/*
 * Scoring, rebuilt from real drinking data (see the research doc, Dec 2026):
 * - Occasion, place, weather and mood boost the drink types people actually reach for
 *   in that situation (Morning Consult 2026, Holmes et al. 2023, BMJ Open 2017,
 *   YouGov 2026, Numerator, CGA by NIQ).
 * - Each bottle's own style tags add a smaller nudge, so bottles of the same type differ.
 * - A small popularity bonus from LCBO sales stops niche bottles winning on ties,
 *   and bottles that score close to the best are drawn at random, closer ones likelier.
 */

// ── Drink types ───────────────────────────────────────────────────────────────

type DrinkKey =
  | 'whisky' | 'vodka' | 'gin' | 'rum' | 'tequila' | 'mezcal' | 'liqueur' | 'beer' | 'cider'
  | 'spritz' | 'cream' | 'lightRum' | 'spicedRum' | 'sipping' | 'jager'
  | 'stout' | 'lightBeer' | 'mexLager' | 'premLager' | 'domLager' | 'wheat' | 'ipa' | 'abbey'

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
  // Beer styles, so the beers don't all score the same
  'guinness-draught': ['stout'],
  'bud-light': ['lightBeer'],
  'corona-extra': ['mexLager'],
  'heineken': ['premLager'],
  'budweiser': ['domLager'],
  'molson-canadian': ['domLager'],
  'labatt-blue': ['domLager'],
  'coors-light': ['lightBeer'],
  'michelob-ultra': ['lightBeer'],
  'stella-artois': ['premLager'],
  'peroni': ['premLager'],
  'pilsner-urquell': ['premLager'],
  'steam-whistle': ['premLager'],
  'modelo-especial': ['mexLager'],
  'hoegaarden': ['wheat'],
  'blue-moon': ['wheat'],
  'sierra-nevada-pale': ['ipa'],
  'lagunitas-ipa': ['ipa'],
  'goose-island-ipa': ['ipa'],
  'mad-tom-ipa': ['ipa'],
  'leffe-blonde': ['abbey'],
}

function tagsOf(b: Brand): DrinkKey[] {
  return [GROUP[b.category], ...(EXTRA_TAGS[b.id] ?? [])]
}

// LCBO spirits sales share (Q2 FY25-26) and Statistics Canada category share, scaled 0–1
const POPULARITY: Record<DrinkKey, number> = {
  whisky: 1, beer: 0.8, vodka: 0.75, liqueur: 0.4, cider: 0.65, rum: 0.35, tequila: 0.35,
  gin: 0.2, mezcal: 0.1,
  spritz: 0, cream: 0, lightRum: 0, spicedRum: 0, sipping: 0, jager: 0,
  stout: 0, lightBeer: 0, mexLager: 0, premLager: 0, domLager: 0, wheat: 0, ipa: 0, abbey: 0,
}
// LCBO top sellers by net sales, Jun–Oct 2025
const TOP_SELLERS = new Set(['smirnoff', 'crown-royal', 'captain-morgan-spiced', 'absolut', 'corona-extra', 'heineken'])

// ── Situation boosts: +2 strong fit, +1 good fit, −1 poor fit ────────────────

type Boost = Partial<Record<DrinkKey, number>>

const OCCASION: Record<string, Boost> = {
  'house party': { domLager: 2, lightBeer: 2, vodka: 2, beer: 2, tequila: 1, rum: 1, cider: 1 },
  'pre-game':    { domLager: 2, lightBeer: 2, vodka: 2, tequila: 2, jager: 2, beer: 1, rum: 1 },
  'game night':  { ipa: 1, domLager: 2, beer: 2, whisky: 1, rum: 1 },
  'solo unwind': { stout: 1, ipa: 1, abbey: 2, lightBeer: -1, beer: 2, whisky: 2, sipping: 2, cider: 1, cream: 1, gin: 1 },
  'date night':  { premLager: 1, wheat: 1, abbey: 1, gin: 2, spritz: 2, sipping: 2, vodka: 1, whisky: 1, tequila: 1, rum: 1, liqueur: 1, beer: -1, cider: -1, jager: -1 },
  'celebration': { mexLager: 1, premLager: 1, wheat: 1, cider: 1, tequila: 2, spritz: 2, vodka: 1, liqueur: 1, rum: 1, mezcal: 1 },
}

const PLACE: Record<string, Boost> = {
  'home':           { beer: 2, whisky: 1, cider: 1, rum: 1, cream: 1 },
  'bar':            { stout: 1, premLager: 2, ipa: 2, tequila: 2, whisky: 2, vodka: 1, beer: 1, gin: 1, mezcal: 1 },
  'club':           { mexLager: 1, vodka: 2, tequila: 2, jager: 1, rum: 1 },
  'restaurant':     { premLager: 1, wheat: 1, abbey: 1, ipa: 1, spritz: 2, gin: 2, sipping: 1, tequila: 1, mezcal: 1 },
  "friend's place": { beer: 2, vodka: 2, rum: 1, cider: 1 },
  'outdoors':       { stout: -1, abbey: -1, beer: 2, cider: 2, tequila: 1, lightRum: 1, spritz: 1, cream: -1, sipping: -1 },
}

const WEATHER: Record<string, Boost> = {
  'hot':   { stout: -1, abbey: -1, ipa: -1, wheat: 2, lightBeer: 2, mexLager: 2, beer: 2, spritz: 2, vodka: 2, lightRum: 2, cider: 2, tequila: 1, gin: 1, cream: -1, sipping: -1, whisky: -1 },
  'warm':  { stout: -1, wheat: 2, mexLager: 2, spritz: 2, beer: 2, cider: 2, vodka: 1, tequila: 1, gin: 1, rum: 1 },
  'cool':  { premLager: 1, ipa: 1, abbey: 1, whisky: 1, rum: 1, liqueur: 1 },
  'rainy': { stout: 1, ipa: 1, whisky: 1, rum: 1, liqueur: 1 },
  'cold':  { stout: 2, abbey: 1, wheat: -1, mexLager: -1, lightBeer: -1, whisky: 2, cream: 2, spicedRum: 1, liqueur: 1, sipping: 1 },
  'snowy': { stout: 2, abbey: 1, wheat: -1, mexLager: -1, lightBeer: -1, whisky: 2, cream: 2, spicedRum: 1, liqueur: 1, sipping: 1 },
  'any':   {},
}

const MOOD: Record<string, Boost> = {
  'chill':       { beer: 2, ipa: 1, sipping: 1, cider: 1 },
  'melancholy':  { stout: 1, abbey: 1, ipa: 1, beer: 1, whisky: 1, cream: 1, sipping: 1 },
  'savage':      { lightBeer: 1, ipa: 1, domLager: 1, tequila: 2, mezcal: 2, jager: 2, vodka: 1 },
  'spicy':       { tequila: 2, mezcal: 2, spicedRum: 1, vodka: 1 },
  'adventurous': { stout: 1, ipa: 2, abbey: 1, mezcal: 2, tequila: 1, gin: 1, jager: 1 },
  'radiant':     { spritz: 2, vodka: 1, tequila: 1, gin: 1, lightRum: 1, cider: 1 },
  'classy':      { gin: 2, sipping: 2, whisky: 1, spritz: 1, tequila: 1 },
}

const WEIGHT = { occasion: 1.5, place: 1, weather: 1, mood: 1 }

// Specialist bottles (sippers, spritz liqueurs, cream liqueurs) fit their own moments;
// in a generic moment for their category they get half credit
const SPECIALIST: DrinkKey[] = ['sipping', 'spritz', 'cream']

function boostFor(b: Brand, table: Boost | undefined): number {
  if (!table) return 0
  const special = (EXTRA_TAGS[b.id] ?? []).filter(t => SPECIALIST.includes(t))
  const specialVals = special.map(t => table[t]).filter((v): v is number => v !== undefined)
  if (specialVals.length) return Math.max(...specialVals)
  // Best positive fit plus worst negative fit, so stacked tags don't double count
  const vals = tagsOf(b).map(t => table[t]).filter((v): v is number => v !== undefined)
  if (!vals.length) return 0
  const raw = Math.max(0, ...vals) + Math.min(0, ...vals)
  return special.length && raw > 0 ? raw / 2 : raw
}

// ── Brand vibe: a smaller nudge from each bottle's own style tags ─────────────

const VIBES: Record<string, Record<string, string[]>> = {
  occasion: {
    'house party': ['party', 'social', 'fun', 'casual'],
    'pre-game':    ['party', 'late-night', 'edgy', 'club', 'fun'],
    'game night':  ['game-day', 'casual', 'pub', 'social'],
    'solo unwind': ['cozy', 'relaxed', 'sipping', 'smooth', 'laid-back', 'chill'],
    'date night':  ['refined', 'elegant', 'classy', 'sophisticated', 'lux', 'evening', 'sleek'],
    'celebration': ['celebratory', 'lux', 'party', 'premium', 'bright'],
  },
  place: {
    'home':           ['cozy', 'approachable', 'easygoing', 'smooth'],
    'bar':            ['classic', 'bold', 'cocktail-friendly', 'cocktail-forward'],
    'club':           ['club', 'party', 'sleek', 'lux', 'trendy'],
    'restaurant':     ['refined', 'elegant', 'aperitivo', 'classic', 'sophisticated'],
    "friend's place": ['social', 'easygoing', 'casual', 'friendly'],
    'outdoors':       ['beachy', 'sunny', 'refreshing', 'daytime', 'island', 'coastal', 'golden-hour'],
  },
  weather: {
    'hot':   ['refreshing', 'beachy', 'sunny', 'light', 'crisp', 'spritz'],
    'warm':  ['sunny', 'golden-hour', 'refreshing', 'bright', 'daytime'],
    'cool':  ['evening', 'smooth'],
    'rainy': ['cozy', 'evening'],
    'cold':  ['warm', 'cozy', 'rich', 'dessert', 'dark'],
    'snowy': ['warm', 'cozy', 'rich', 'dessert', 'dark'],
  },
  mood: {
    'radiant':     ['bright', 'sunny', 'vibrant', 'colorful', 'fun', 'celebratory'],
    'chill':       ['chill', 'laid-back', 'relaxed', 'easygoing', 'smooth'],
    'spicy':       ['bold', 'edgy', 'dark'],
    'savage':      ['bold', 'edgy', 'strong', 'party', 'dark'],
    'classy':      ['classy', 'refined', 'elegant', 'lux', 'sophisticated', 'premium'],
    'adventurous': ['adventurous', 'craft', 'quirky', 'acquired-taste', 'edgy'],
    'melancholy':  ['cozy', 'dark', 'rich', 'sipping'],
  },
}
const VIBE_POINTS = 0.3

function vibeFor(b: Brand, dim: string, answer: string): number {
  const wanted = VIBES[dim]?.[answer] ?? []
  return b.vibeTags.some(v => wanted.includes(v.toLowerCase())) ? VIBE_POINTS : 0
}

// ── Scoring one bottle ───────────────────────────────────────────────────────

type ReasonDim = 'occasion' | 'place' | 'weather' | 'mood'
export type Reason = { dim: ReasonDim; points: number }

const TABLES: Record<ReasonDim, Record<string, Boost>> = { occasion: OCCASION, place: PLACE, weather: WEATHER, mood: MOOD }
const DIMS: ReasonDim[] = ['occasion', 'place', 'weather', 'mood']

export function scoreOne(b: Brand, a: Answers): { score: number; maxScore: number; reasons: Reason[] } {
  let score = 0
  let maxScore = 0
  const reasons: Reason[] = []
  for (const dim of DIMS) {
    const answer = a[dim]
    if (!answer || answer === 'any') continue
    const points = boostFor(b, TABLES[dim][answer]) * WEIGHT[dim] + vibeFor(b, dim, answer)
    score += points
    maxScore += 2 * WEIGHT[dim] + VIBE_POINTS
    if (points > 0) reasons.push({ dim, points })
  }
  return { score, maxScore, reasons }
}

function popularity(b: Brand): number {
  const base = Math.max(...tagsOf(b).map(t => POPULARITY[t])) * 0.6
  return base + (TOP_SELLERS.has(b.id) ? 0.2 : 0)
}

// ── Try another order ────────────────────────────────────────────────────────
// Walks down the matches for these answers, best first, but doesn't serve the same
// kind of bottle twice in a row when a close-scoring different kind is available,
// so five whiskeys don't come up back to back. Every bottle appears once.
const FAMILY: Record<Brand['category'], string> = {
  whiskey: 'whisky', tennessee: 'whisky', bourbon: 'whisky', scotch: 'whisky',
  vodka: 'vodka', gin: 'gin', rum: 'rum', tequila: 'agave', mezcal: 'agave',
  liqueur: 'liqueur', beer: 'beer', cider: 'cider',
}
const VARIETY_GAP = 2
const BEER_STYLES: DrinkKey[] = ['stout', 'lightBeer', 'mexLager', 'premLager', 'domLager', 'wheat', 'ipa', 'abbey']
export const familyOf = (b: Brand) =>
  b.category === 'beer' ? (EXTRA_TAGS[b.id] ?? []).find(t => BEER_STYLES.includes(t)) ?? 'beer' : FAMILY[b.category]

export function tryOrder(ranked: RankedBrand[]): RankedBrand[] {
  if (ranked.length < 3) return ranked
  const left = ranked.slice(1)
  const out = [ranked[0]]
  while (left.length) {
    const lastFam = familyOf(out[out.length - 1].brand)
    const best = left[0].score
    let i = left.findIndex(r => familyOf(r.brand) !== lastFam && r.score >= best - VARIETY_GAP)
    if (i < 0) i = 0
    out.push(left.splice(i, 1)[0])
  }
  return out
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

export function pickMixer(winner: Brand | undefined, _answers?: Answers): string {
  if (!winner?.mixers.length) return 'soda water'
  return rndFrom(winner.mixers)
}

const NEAR_TIE = 1.5
const TEMPERATURE = 0.5

function hasAnswers(a: Answers): boolean {
  return Object.values(a).some(v => v !== undefined && v !== '')
}

function scorePool(pool: Brand[], answers: Answers): ScoreResult {
  let scored: (RankedBrand & { match: number })[]

  if (!hasAnswers(answers)) {
    // Skipped quiz: a fair shuffle, so every session is different
    scored = pool.map(b => ({ brand: b, score: 0, maxScore: 0, match: 0 }))
    for (let i = scored.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [scored[i], scored[j]] = [scored[j], scored[i]]
    }
  } else {
    scored = pool.map(b => {
      const { score, maxScore } = scoreOne(b, answers)
      return { brand: b, score: score + popularity(b), maxScore, match: maxScore ? score / maxScore : 0 }
    })
    scored.sort((x, y) => y.score - x.score)
    // Near-ties rotate: bottles within NEAR_TIE of the best are drawn in a weighted random
    // order (closer scores are likelier), so the same answers don't always give the same bottle
    const best = scored[0].score
    const near = scored.filter(x => x.score >= best - NEAR_TIE)
    const rest = scored.filter(x => x.score < best - NEAR_TIE)
    const gumbel = () => -Math.log(-Math.log(Math.random() || Number.MIN_VALUE))
    const drawn = near
      .map(x => ({ x, key: x.score + TEMPERATURE * gumbel() }))
      .sort((a, b) => b.key - a.key)
      .map(({ x }) => x)
    scored = [...drawn, ...rest]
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

export function scoreBrands(answers: Answers): ScoreResult {
  return scorePool(brands, answers)
}

// ── Beer night or liquor night ───────────────────────────────────────────────
// Step 1 settles the side from the answers alone, using a fixed fit per answer, so the
// number of bottles on a side never changes its odds. Step 2 picks the bottle within it.

export type Side = 'beer' | 'liquor'

export function sideOf(b: Brand): Side {
  return b.category === 'beer' || b.category === 'cider' ? 'beer' : 'liquor'
}

type Fit = { beer: number; liquor: number }

// How well each side fits each answer, 0 to 2 (research doc, Dec 2026):
// Morning Consult 2026 (sports 53% beer, relaxing at home beer 43%, parties imported
// beer 38% vs vodka 35%, nights out tequila 28%), CGA by NIQ (spirits lead US on-premise),
// Holmes et al. 2023 (big nights out moved from beer to spirits), TrueView (beer and shots
// rate poorly on dates), heatwave data (beer holds, spirits drop), Numerator (holiday
// whisky and liqueurs), BMJ Open 2017 (spirits: energised, confident; beer: relaxed).
const SIDE_FIT: Record<string, Record<string, Fit>> = {
  occasion: {
    'house party': { beer: 1.2, liquor: 1.0 },
    'pre-game':    { beer: 0.7, liquor: 1.6 },
    'game night':  { beer: 2.0, liquor: 0.5 },
    'solo unwind': { beer: 1.5, liquor: 1.0 },
    'date night':  { beer: 0.3, liquor: 1.8 },
    'celebration': { beer: 0.5, liquor: 1.8 },
  },
  place: {
    'home':           { beer: 1.6, liquor: 0.9 },
    'bar':            { beer: 1.4, liquor: 1.1 },
    'club':           { beer: 0.3, liquor: 2.0 },
    'restaurant':     { beer: 0.8, liquor: 1.5 },
    "friend's place": { beer: 1.5, liquor: 1.0 },
    'outdoors':       { beer: 2.0, liquor: 0.6 },
  },
  weather: {
    'hot':   { beer: 1.6, liquor: 0.7 },
    'warm':  { beer: 1.3, liquor: 1.0 },
    'cool':  { beer: 1.0, liquor: 1.1 },
    'rainy': { beer: 1.1, liquor: 1.0 },
    'cold':  { beer: 0.7, liquor: 1.4 },
    'snowy': { beer: 0.7, liquor: 1.4 },
  },
  mood: {
    'radiant':     { beer: 0.9, liquor: 1.3 },
    'chill':       { beer: 1.7, liquor: 0.6 },
    'spicy':       { beer: 0.5, liquor: 1.6 },
    'savage':      { beer: 0.4, liquor: 1.8 },
    'classy':      { beer: 0.4, liquor: 1.6 },
    'adventurous': { beer: 0.8, liquor: 1.3 },
    'melancholy':  { beer: 1.3, liquor: 1.0 },
  },
}

// Place and occasion decide the most; weather the least
const SIDE_WEIGHT: Record<ReasonDim, number> = { place: 1.5, occasion: 1.5, mood: 0.8, weather: 0.6 }

export type SidePick = { side: Side; why: string; beer: number; liquor: number }

const WHY_PHRASE: Record<ReasonDim, Record<string, string>> = {
  occasion: {
    'solo unwind': 'flying solo', 'date night': 'date night', 'house party': 'a house party',
    'game night': 'game night', 'celebration': 'a celebration', 'pre-game': 'the pre-game',
  },
  place: {
    'home': 'staying in', 'bar': 'the bar', 'club': 'the club', 'restaurant': 'dinner out',
    "friend's place": "a friend's place", 'outdoors': 'being outside',
  },
  weather: {
    'hot': 'the heat', 'warm': 'warm weather', 'cool': 'cool weather', 'cold': 'the cold',
    'rainy': 'the rain', 'snowy': 'the snow',
  },
  mood: {
    'radiant': 'a radiant mood', 'chill': 'a chill mood', 'spicy': 'a spicy mood', 'savage': 'savage energy',
    'classy': 'a classy mood', 'adventurous': 'an adventurous mood', 'melancholy': 'a melancholy mood',
  },
}

export function pickSide(a: Answers): SidePick {
  let beer = 0
  let liquor = 0
  const pulls: { dim: ReasonDim; lean: number }[] = []
  for (const dim of DIMS) {
    const fit = a[dim] ? SIDE_FIT[dim][a[dim] as string] : undefined
    if (!fit) continue
    const w = SIDE_WEIGHT[dim]
    beer += fit.beer * w
    liquor += fit.liquor * w
    pulls.push({ dim, lean: (fit.beer - fit.liquor) * w })
  }

  // Nothing to go on (everything skipped, or only "any" weather): a fair coin
  if (!pulls.length) {
    const side: Side = Math.random() < 0.5 ? 'beer' : 'liquor'
    return { side, beer, liquor, why: `Nothing to go on, so we flipped a coin. ${side === 'beer' ? 'Beer' : 'Liquor'} won.` }
  }

  const side: Side = liquor > beer ? 'liquor' : 'beer' // a dead heat goes to beer
  if (Math.abs(beer - liquor) < 0.01) {
    return { side, beer, liquor, why: 'Dead even on your answers, so beer gets the nod.' }
  }

  const sign = side === 'beer' ? 1 : -1
  const reasons = pulls
    .filter(p => p.lean * sign > 0)
    .sort((x, y) => y.lean * sign - x.lean * sign)
    .slice(0, 2)
    .map(p => WHY_PHRASE[p.dim][a[p.dim] as string])
  const what = side === 'beer' ? "That's beer." : "That's a liquor call."
  const why = reasons.length === 2
    ? `${capFirst(reasons[0])} and ${reasons[1]}. ${what}`
    : `${capFirst(reasons[0])} tips it. ${what}`
  return { side, beer, liquor, why }
}

/** Step 2: rank only the bottles on one side, with the same scoring as before. */
export function scoreSide(answers: Answers, side: Side): ScoreResult {
  return scorePool(brands.filter(b => sideOf(b) === side), answers)
}

// ── Explanation line: only says what actually matched ────────────────────────

function rnd<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)] }

const SITUATION_PHRASE: Record<string, Record<string, string>> = {
  occasion: {
    'solo unwind': 'a solo night', 'date night': 'date night', 'house party': 'a house party',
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

  const { reasons } = scoreOne(brand, ans)
  const situation = [...reasons]
    .sort((x, y) => y.points - x.points)
    .slice(0, 2)
    .map(r => SITUATION_PHRASE[r.dim][ans[r.dim] ?? ''])
    .filter(Boolean)

  if (!situation.length) {
    return rnd([
      `Wildcard: ${name} doesn't match much of what you said, but it's a solid bottle.`,
      `Off-script pick. ${name} is a change of pace from your answers.`,
    ])
  }

  const verb = situation.length > 1 ? 'call' : 'calls'
  let line = rnd([
    `${name} fits ${joinAnd(situation)}.`,
    `Made for ${joinAnd(situation)}: ${name}.`,
    `${capFirst(joinAnd(situation))} ${verb} for ${name}.`,
  ])

  if (TOP_SELLERS.has(brand.id) && Math.random() < 0.5) {
    line += ` It's one of Ontario's best sellers for a reason.`
  }
  return line
}
