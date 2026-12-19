import React from 'react'
export default function FooterLegal() {
  return (
    <div className="text-center text-xs mt-6 space-y-2">
      <p>
        <a href="/drinks/" className="text-white/80 underline hover:text-white">
          All drinks and cocktail recipes
        </a>
      </p>
      <p className="text-white/80">Must be legal drinking age in your jurisdiction. Drink responsibly.</p>
    </div>
  )
}
