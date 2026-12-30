import React, { useMemo, useState, useRef, useEffect } from 'react'
import Dither from './components/Dither'
import ProgressBar from './components/ProgressBar'
import StepCard from './components/StepCard'
import ResultsCard from './components/ResultsCard'
import FooterLegal from './components/FooterLegal'
import QuickPick from './components/QuickPick'
import DrinkDirectory from './components/DrinkDirectory'
import type { Answers, Brand } from './types'
import { drinkName } from './lib/serve.mjs'
import { optionsFor, dropContradictions } from './logic/combos'
import { tryOrder, familyOf, scoreSide, pickSide, sideOf, wittyRationale, pickMixer } from './logic/scorer'
import type { Side } from './logic/scorer'
import { readSharedResult, buildShareUrl, clearSharedParams } from './lib/shareLink'
import brandsRaw from './data/brands.json'

const steps = [
  { key: 'mood',      title: 'Mood right now?',        options: ['chill','savage','adventurous','melancholy'] },
  { key: 'place',     title: 'Where are you?',          options: ['home','bar','club','restaurant',"friend's place",'outdoors'] },
  { key: 'occasion',  title: "What's the occasion?",    options: ['solo unwind','date night','house party','game night','celebration','pre-game'] },
  { key: 'weather',   title: 'Weather vibe?',           options: ['hot','warm','cool','cold','rainy','snowy','any'] },
] as const

type StepKey = typeof steps[number]['key']

const validBrandIds = new Set((brandsRaw as { id: string }[]).map(b => b.id))
const allowedOptions: Record<string, readonly string[]> = Object.fromEntries(steps.map(s => [s.key, s.options]))
type Phase = 'quiz' | 'thinking' | 'results' | 'directory'

const allBrands = brandsRaw as Brand[]

// The animated background needs WebGL. Without it (some phones, privacy browsers),
// skip the background instead of letting it take the whole page down.
function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

class BackgroundBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

export default function App() {
  // A shared result link (?r=brand&m=mixer&mood=...) opens straight to that result
  const [initialShared] = useState(() => readSharedResult(validBrandIds, allowedOptions))
  const [shared, setShared]     = useState<{ brandId: string; mixer?: string } | null>(
    initialShared ? { brandId: initialShared.brandId, mixer: initialShared.mixer } : null
  )
  const [phase, setPhase]       = useState<Phase>(initialShared ? 'results' : 'quiz')
  const [step, setStep]         = useState(0)
  const [answers, setAnswers]   = useState<Answers>(initialShared?.answers ?? {})
  // Which side is showing (null = the side the answers picked) and how far 'Try another' has gone on each
  const [sideOverride, setSideOverride] = useState<Side | null>(null)
  const [sideIndex, setSideIndex] = useState<Record<Side, number>>({ beer: 0, liquor: 0 })
  const [webgl] = useState(hasWebGL)
  const [advancing, setAdvancing] = useState(false)
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const total   = steps.length

  // The phone's back button moves back through the quiz, results and Browse
  // instead of leaving the site. Each screen gets a history entry; Back restores it.
  const view = useRef({ phase, step })
  const restoring = useRef(false)
  useEffect(() => {
    window.history.replaceState({ dd: { phase, step } }, '')
    const onPop = (e: PopStateEvent) => {
      const v = e.state?.dd as { phase: Phase; step: number } | undefined
      const next = v ?? { phase: 'quiz' as Phase, step: 0 }
      if (next.phase === view.current.phase && next.step === view.current.step) return
      restoring.current = true
      clearAdvanceTimer()
      setAdvancing(false)
      setPhase(next.phase)
      setStep(next.step)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    if (phase === 'thinking') return
    const prev = view.current
    view.current = { phase, step }
    if (restoring.current) { restoring.current = false; return }
    if (prev.phase === phase && prev.step === step) return
    window.history.pushState({ dd: { phase, step } }, '')
  }, [phase, step])

  const current = steps[step]

  const setAnswer = (key: StepKey, value?: string) =>
    setAnswers(prev => dropContradictions({ ...prev, [key]: value }))

  const currentOptions = optionsFor(current.key, current.options as readonly string[], answers)

  const clearAdvanceTimer = () => {
    if (advanceTimer.current) {
      clearTimeout(advanceTimer.current)
      advanceTimer.current = null
    }
  }

  const goNext = (fromStep: number) => {
    if (fromStep >= total - 1) { leaveShared(); setPhase('thinking') }
    else setStep(fromStep + 1)
  }

  // thinking interstitial → results after 1800ms
  useEffect(() => {
    if (phase === 'thinking') {
      const t = setTimeout(() => setPhase('results'), 1800)
      return () => clearTimeout(t)
    }
  }, [phase])

  // auto-advance 400ms after chip selection
  const handleAnswer = (key: StepKey, value: string) => {
    setAnswer(key, value)
    setAdvancing(true)
    clearAdvanceTimer()
    const capturedStep = step
    advanceTimer.current = setTimeout(() => {
      setAdvancing(false)
      goNext(capturedStep)
    }, 400)
  }

  const advance = () => {
    clearAdvanceTimer()
    setAdvancing(false)
    goNext(step)
  }

  const skip = () => {
    setAnswer(current.key, undefined)
    clearAdvanceTimer()
    setAdvancing(false)
    goNext(step)
  }

  const randomize = () => {
    const opts = currentOptions
    handleAnswer(current.key, opts[Math.floor(Math.random() * opts.length)])
  }

  const leaveShared = () => {
    if (shared) {
      setShared(null)
      clearSharedParams()
    }
  }

  const retake = () => {
    leaveShared()
    clearAdvanceTimer()
    setAdvancing(false)
    setAnswers({})
    setStep(0)
    setPhase('quiz')
    setSideOverride(null)
    setSideIndex({ beer: 0, liquor: 0 })
  }

  const handleSkipQuiz = () => {
    leaveShared()
    setAnswers({})
    setSideOverride(null)
    setSideIndex({ beer: 0, liquor: 0 })
    setPhase('results')
  }

  // Step 1: beer night or liquor night. Step 2: the best bottle on each side.
  const sidePick = useMemo(() => pickSide(answers), [answers])
  const sideResults = useMemo(
    () => ({ beer: scoreSide(answers, 'beer'), liquor: scoreSide(answers, 'liquor') }),
    [answers]
  )
  const sharedBrand = shared ? allBrands.find(b => b.id === shared.brandId) : undefined
  const sharedSide  = sharedBrand ? sideOf(sharedBrand) : undefined
  const naturalSide: Side = sharedSide ?? sidePick.side
  const activeSide: Side  = sideOverride ?? naturalSide
  const flipped     = activeSide !== naturalSide
  const { ranked: matches, alts, confidence } = sideResults[activeSide]
  // Try another walks this list: best match first, then varied next-best matches, no repeats
  const ranked = useMemo(() => tryOrder(matches), [matches])
  const showShared  = !!sharedBrand && activeSide === sharedSide

  const flip = () => setSideOverride(activeSide === 'beer' ? 'liquor' : 'beer')

  const reroll = () => {
    if (showShared) {
      // Leave the shared pick: the next result is the top match on this side for the same
      // answers, or the one after it when the shared pick was already the top match
      const sharedIdx = ranked.findIndex(r => r.brand.id === shared!.brandId)
      leaveShared()
      setSideOverride(activeSide)
      setSideIndex(prev => ({ ...prev, [activeSide]: sharedIdx === 0 ? 1 % ranked.length : 0 }))
      return
    }
    setSideIndex(prev => ({ ...prev, [activeSide]: (prev[activeSide] + 1) % ranked.length }))
  }
  // Tapping an alternative shows it as the result, on the same side
  const pickAlt = (id: string) => {
    const idx = ranked.findIndex(r => r.brand.id === id)
    if (idx < 0) return
    if (showShared) { leaveShared(); setSideOverride(activeSide) }
    setSideIndex(prev => ({ ...prev, [activeSide]: idx }))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const winner = showShared ? sharedBrand : ranked[sideIndex[activeSide] % ranked.length]?.brand
  const mixer  = useMemo(() => {
    if (showShared && sharedBrand && shared?.mixer && sharedBrand.mixers.includes(shared.mixer)) return shared.mixer
    return pickMixer(winner, answers)
  }, [winner, answers, showShared, sharedBrand, shared])

  const sideWhy = flipped
    ? (activeSide === 'beer' ? 'Your call. Beer it is.' : 'Your call. Liquor it is.')
    : showShared && sharedSide !== sidePick.side
      ? 'This is the pick they shared.'
      : sidePick.why
  // "Want something different?": the next two matches after the one showing, each a
  // different kind of bottle from it and from each other, so they change with Try another
  const shownAlts = useMemo(() => {
    if (!winner) return alts
    const start = Math.max(0, ranked.findIndex(r => r.brand.id === winner.id))
    const seen = new Set([familyOf(winner)])
    const picks: Brand[] = []
    for (let k = 1; k < ranked.length && picks.length < 2; k++) {
      const b = ranked[(start + k) % ranked.length].brand
      if (!seen.has(familyOf(b))) { picks.push(b); seen.add(familyOf(b)) }
    }
    for (let k = 1; k < ranked.length && picks.length < 2; k++) {
      const b = ranked[(start + k) % ranked.length].brand
      if (b.id !== winner.id && !picks.includes(b)) picks.push(b)
    }
    return picks
  }, [winner, ranked, alts])
  const shareUrl  = winner ? buildShareUrl(winner.id, mixer, answers) : undefined
  const shareText = winner
    ? `Drunkard's Dilemma says I'm drinking ${drinkName(winner, mixer)} tonight. What's yours?`
    : undefined

  const rationale = useMemo(
    () => winner
      ? wittyRationale(answers, winner)
      : 'Nothing matched cleanly. Pick any whiskey and call it a character arc.',
    [answers, winner]
  )

  return (
    <>
      {/* Dither background — full viewport, behind everything */}
      <div className="fixed inset-0 -z-10" aria-hidden="true">
        {webgl && <BackgroundBoundary>
        <Dither
          waveColor={[1, 0.1411764705882353, 0.1411764705882353]}
          enableMouseInteraction={true}
          mouseRadius={0.3}
          colorNum={4}
          waveAmplitude={0.3}
          waveFrequency={3}
          waveSpeed={0.05}
          pixelSize={2}
        />
        </BackgroundBoundary>}
      </div>

      {/* Thinking overlay — outside <main> so it covers full viewport incl. top gap */}
      {phase === 'thinking' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/90 backdrop-blur-sm">
          <div className="thinking-pulse">🍸</div>
          <div className="text-sm font-semibold text-white/80 tracking-wide">
            Finding your drink
            <span className="think-dots">
              <span>.</span><span>.</span><span>.</span>
            </span>
          </div>
          <div className="text-xs text-white/30">Matching your answers to 58 brands</div>
        </div>
      )}

      <main className="min-h-screen max-w-md mx-auto px-4 py-6 space-y-6">
        <header className="header-bar">
          <button className="header-left hover:opacity-75 transition-opacity" onClick={retake}>
            <img src="/logo.svg" alt="Drunkard's Dilemma" className="w-9 h-9" />
            <div>
              <h1 className="text-xl font-extrabold leading-tight">Drunkard's Dilemma</h1>
              <p className="text-white/75 text-xs">You answer. We suggest. You decide.</p>
            </div>
          </button>
          <button
            className="btn text-sm text-white bg-black/40 backdrop-blur-sm border border-white/20 hover:bg-black/60 transition-colors"
            onClick={() => { leaveShared(); setPhase('directory') }}
          >
            Browse
          </button>
        </header>

        {phase === 'directory' ? (
          <DrinkDirectory onBack={() => window.history.back()} />
        ) : phase === 'quiz' ? (
          <>
            {step === 0 && <QuickPick onSkip={handleSkipQuiz} />}
            <ProgressBar step={step + 1} total={total} />
            <div key={step} className="step-enter">
              <StepCard
                title={current.title}
                options={currentOptions}
                value={(answers as Record<string, string | undefined>)[current.key]}
                onChange={v => handleAnswer(current.key, v)}
                onRandomize={randomize}
                onSkip={skip}
                advancing={advancing}
              />
            </div>

            {/* Nav: Back always available; primary CTA only on final step */}
            <div className="flex gap-3 items-center">
              {step > 0 && (
                <button
                  className="btn text-sm text-white bg-black/40 backdrop-blur-sm border border-white/20 hover:bg-black/60 transition-colors"
                  onClick={() => { clearAdvanceTimer(); setAdvancing(false); setStep(s => s - 1) }}
                >
                  ← Back
                </button>
              )}
              {step === total - 1 ? (
                <button className="btn btn-primary flex-1 text-base" onClick={advance}>
                  See my drink →
                </button>
              ) : (answers as Record<string, string | undefined>)[current.key] && !advancing ? (
                <button className="btn btn-primary flex-1 text-base" onClick={advance}>
                  Next →
                </button>
              ) : null}
            </div>
          </>
        ) : phase === 'results' ? (
          <>
            <div className="card text-center space-y-3">
              <h2 className="text-4xl font-extrabold leading-tight">It's a {activeSide} night.</h2>
              <p className="text-sm text-white/80">{sideWhy}</p>
              <button
                className="btn text-sm text-white bg-black/40 backdrop-blur-sm border border-white/20 hover:bg-black/60 transition-colors"
                onClick={flip}
              >
                {activeSide === 'beer' ? 'Nah, liquor.' : 'Nah, beer.'}
              </button>
            </div>
            {showShared && (
              <div className="card text-center space-y-3">
                <p className="text-sm text-white/80">Someone shared their drink pick with you.</p>
                <button className="btn btn-primary w-full text-base" onClick={retake}>
                  Find my drink →
                </button>
              </div>
            )}
            <ResultsCard
              brand={winner}
              mixer={mixer}
              rationale={rationale}
              alts={shownAlts}
              confidence={confidence}
              onRetake={retake}
              onReroll={reroll}
              onPickAlt={pickAlt}
              shareUrl={shareUrl}
              shareText={shareText}
            />
          </>
        ) : null}

        <FooterLegal />
      </main>
    </>
  )
}
