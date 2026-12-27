import React from 'react'
import type { Brand } from '../types'
import { serveLine } from '../lib/serve.mjs'

export default function DrinkRecipe({ brand, mixer }: { brand: Brand; mixer: string }) {
  return (
    <div className="bg-white/5 rounded-xl p-4 space-y-1">
      <p className="text-xs text-white/50 uppercase tracking-widest">How to pour it</p>
      <p className="text-base font-semibold">{serveLine(brand, mixer)}</p>
    </div>
  )
}
