// Most logos are PNGs; these few are not, and some bottles have no logo file yet
const OTHER: Record<string, string> = { cointreau: 'jpeg', 'polar-ice': 'svg' }
const NO_FILE = new Set([
  'molson-canadian', 'labatt-blue', 'michelob-ultra', 'peroni', 'pilsner-urquell', 'steam-whistle',
  'blue-moon', 'sierra-nevada-pale', 'lagunitas-ipa', 'goose-island-ipa', 'mad-tom-ipa', 'leffe-blonde',
  'angry-orchard', 'magners',
])
export const logoFile = (id: string) =>
  NO_FILE.has(id) ? '/logos/placeholder.svg' : `/logos/${id}.${OTHER[id] ?? 'png'}`
