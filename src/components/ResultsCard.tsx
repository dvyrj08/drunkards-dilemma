import React, { useState } from 'react'
import type { Brand } from '../types'
import ConvinceMe from './ConvinceMe'
import DrinkRecipe from './DrinkRecipe'
import { drinkName } from '../lib/serve.mjs'
import { logoFile } from '../lib/logoFile'
import CocktailChips from './CocktailChips'
import BrandLogo from './BrandLogo'
import { logoPropsFor } from '../lib/logoMap'
import StoryCard from './StoryCard'
import { shareStory } from '../lib/shareStory'

const catClass: Record<NonNullable<Brand['category']>, string> = {
  whiskey:   'grad-whiskey',
  tennessee: 'grad-whiskey',
  bourbon:   'grad-bourbon',
  scotch:    'grad-scotch',
  vodka:     'grad-vodka',
  gin:       'grad-gin',
  rum:       'grad-rum',
  tequila:   'grad-tequila',
  mezcal:    'grad-mezcal',
  liqueur:   'grad-liqueur',
  cider:     'grad-cider',
  beer:      'grad-beer',
}

const catLabel: Partial<Record<NonNullable<Brand['category']>, string>> = {
  tennessee: 'Tennessee Whiskey',
}

// Only a strong match earns a badge; weaker matches show none rather than a
// negative label that reads like the quiz is unsure
const STRONG_MATCH = 70

export default function ResultsCard({
  brand, mixer, rationale, onRetake, alts, confidence, onReroll, onPickAlt, shareUrl, shareText
}: {
  brand?: Brand
  mixer: string
  rationale: string
  onRetake: () => void
  alts: Brand[]
  confidence: number
  onReroll: () => void
  onPickAlt?: (id: string) => void
  shareUrl?: string
  shareText?: string
}) {
  const [shareNote, setShareNote] = useState<string | null>(null)
  const grad = brand ? catClass[brand.category] : 'bg-white/10'

  return (
    <div className="rounded-2xl overflow-hidden shadow-lg results-enter">
      {/* ── Hero ── */}
      <div className={`${grad} px-5 pt-8 pb-6 flex flex-col items-center text-center gap-3`}>
        {brand?.category && (
          <span className="category-pill self-end -mt-4">{catLabel[brand.category] ?? brand.category}</span>
        )}

        {brand && confidence >= STRONG_MATCH && (
          <span className="text-xs font-bold tracking-widest uppercase bg-white/15 backdrop-blur-sm border border-white/30 px-3 py-1 rounded-full">
            Strong match
          </span>
        )}

        {brand
          ? <ConvinceMe key={brand.id} brand={brand} />
          : <BrandLogo name="" size={120} className="logo-chip shadow-2xl" />
        }

        <div>
          <h2 className="text-4xl font-extrabold drop-shadow-sm leading-tight">{brand?.displayName || 'No Match Found'}</h2>
          <p className="text-white/85 text-sm mt-1 max-w-xs mx-auto">{rationale}</p>
        </div>
      </div>

      {/* ── Details ── */}
      <div className="card !rounded-t-none space-y-4">
        {/* Your drink — full-serve hero line */}
        <div className="bg-white/6 rounded-xl px-4 py-3">
          <p className="text-xs text-white/50 uppercase tracking-widest mb-1">Your drink</p>
          <p className="text-xl font-bold">{brand ? drinkName(brand, mixer) : '—'}</p>
        </div>

        {brand && <DrinkRecipe brand={brand} mixer={mixer} />}

        {brand && brand.cocktails?.length > 0 && (
          <CocktailChips cocktails={brand.cocktails} />
        )}

        {alts.length > 0 && (
          <div>
            <p className="text-sm text-white/60 mb-2">Want something different?</p>
            <div className="flex flex-wrap gap-2">
              {alts.map(a => {
                const lp = logoPropsFor(a.id)
                return (
                  <button type="button" key={a.id} className="chip flex items-center gap-2 cursor-pointer" onClick={() => onPickAlt?.(a.id)}>
                    <BrandLogo {...lp} name={a.displayName} size={26} className="flex-shrink-0" />
                    {a.displayName}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button className="btn btn-primary" onClick={onRetake}>Retake</button>
          <button className="btn flex-1" onClick={onReroll}>
            Try another →
          </button>
          <button
            className="btn"
            onClick={async () => {
              try {
                const outcome = await shareStory(
                  'story-card-root',
                  shareUrl && shareText ? { url: shareUrl, text: shareText } : undefined,
                )
                if (outcome === 'copied') {
                  setShareNote('Link copied')
                  setTimeout(() => setShareNote(null), 2500)
                }
              } catch (err) {
                console.error('Share failed', err)
              }
            }}
          >
            {shareNote ?? 'Share'}
          </button>
        </div>
      </div>

      {brand && (
        <StoryCard
          brand={brand}
          mixer={mixer}
          rationale={rationale}
          logoSrc={logoFile(brand.id)}
        />
      )}
    </div>
  )
}
