import type { Answers } from '../types'

const ANSWER_KEYS = ['mood', 'place', 'occasion', 'weather', 'flavor', 'strength', 'budget', 'mixerMood'] as const

export type SharedResult = { brandId: string; mixer?: string; answers: Answers }

/** Link that reopens this exact result. Answers ride along so the rationale fits. */
export function buildShareUrl(brandId: string, mixer: string, answers: Answers): string {
  const p = new URLSearchParams()
  p.set('r', brandId)
  if (mixer) p.set('m', mixer)
  for (const k of ANSWER_KEYS) {
    const v = answers[k]
    if (v) p.set(k, v)
  }
  p.set('utm_source', 'share')
  return `${window.location.origin}/?${p.toString()}`
}

/**
 * Reads a shared result from the address bar. Only known brand ids and quiz
 * options are accepted, so a crafted link can't put arbitrary text on the page.
 * The mixer is checked against the brand later, once the brand is known.
 */
export function readSharedResult(
  validBrandIds: Set<string>,
  allowedOptions: Record<string, readonly string[]>,
): SharedResult | null {
  if (typeof window === 'undefined') return null
  const p = new URLSearchParams(window.location.search)
  const brandId = p.get('r')
  if (!brandId || !validBrandIds.has(brandId)) return null

  const answers: Record<string, string> = {}
  for (const k of ANSWER_KEYS) {
    const v = p.get(k)
    if (v && allowedOptions[k]?.includes(v)) answers[k] = v
  }
  return { brandId, mixer: p.get('m') ?? undefined, answers: answers as Answers }
}

/** Drops the shared-result params so a retake starts clean. replaceState adds no pageview. */
export function clearSharedParams(): void {
  if (window.location.search) window.history.replaceState(null, '', window.location.pathname)
}
