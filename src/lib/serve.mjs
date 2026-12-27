// How to pour a bottle with a mixer. Used by the quiz result and the /mix/ pages,
// so both say the same thing. Plain JS so the page builder (Node) can import it.

export const POUR = '1.5 oz' // one standard Canadian shot, everywhere

const NEAT = new Set(['none', 'neat', 'on the rocks'])
const GARNISH = { 'orange peel': 'an orange peel', 'orange twist': 'an orange twist' }
const HOT = { coffee: 'a mug of hot coffee', 'hot chocolate': 'a mug of hot chocolate' }

const isBeer = b => b.category === 'beer'
const isCider = b => b.category === 'cider'

// The short line under "Your drink", e.g. "Guinness Draught, on its own"
export function drinkName(b, mixer) {
  if (NEAT.has(mixer)) return `${b.displayName}, on its own`
  if (GARNISH[mixer]) return `${b.displayName} with ${GARNISH[mixer]}`
  return `${b.displayName} + ${mixer}`
}

// The full serve, e.g. "1.5 oz Kahlúa with 3 oz milk, over ice"
export function serveLine(b, mixer) {
  const n = b.displayName
  if (isBeer(b)) {
    if (NEAT.has(mixer)) return b.id === 'guinness-draught' ? `${n} poured into a pint glass, no ice` : `An ice-cold ${n}, straight from the bottle or a chilled glass`
    if (mixer === 'lime juice') return `An ice-cold ${n} with a lime wedge pushed into the neck`
    if (mixer === 'lemon-lime soda' || mixer === 'lemonade') return `Half ${n}, half ${mixer} in a chilled glass (a shandy)`
    if (mixer === 'tomato juice') return `${n} with tomato juice, lime and a salted rim (a michelada)`
    return `${n} topped with a splash of ${mixer} in a chilled glass`
  }
  if (isCider(b)) {
    if (NEAT.has(mixer)) return `${n} over ice`
    return `${n} over ice with a splash of ${mixer}`
  }
  if (NEAT.has(mixer)) return `${POUR} ${n}, neat or on the rocks`
  if (GARNISH[mixer]) return `${POUR} ${n} on the rocks with ${GARNISH[mixer]}`
  if (mixer === 'bitters') return `${POUR} ${n} with a dash of bitters, on the rocks`
  if (HOT[mixer]) return `${POUR} ${n} stirred into ${HOT[mixer]}`
  if (mixer === 'milk' || mixer === 'cream') return `${POUR} ${n} with 3 oz ${mixer}, over ice`
  if (mixer === 'prosecco') return `2 oz ${n}, 3 oz prosecco and a splash of soda water, over ice`
  if (mixer === 'lime juice') return `${POUR} ${n} with 0.75 oz lime juice, shaken over ice`
  if (mixer === 'sour mix') return `${POUR} ${n} with 3 oz sour mix, shaken over ice`
  return `${POUR} ${n} topped with ${mixer}, over ice`
}
