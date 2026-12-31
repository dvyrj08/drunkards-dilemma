// Most logos are PNGs; these few are not, and some bottles have no logo file yet
const OTHER: Record<string, string> = { cointreau: 'jpeg', 'polar-ice': 'svg' }
const NO_FILE = new Set(['michelob-ultra', 'peroni'])
export const logoFile = (id: string) =>
  NO_FILE.has(id) ? '/logos/placeholder.svg' : `/logos/${id}.${OTHER[id] ?? 'png'}`
