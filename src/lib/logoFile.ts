// Most logos are PNGs; these few are not.
const OTHER: Record<string, string> = { cointreau: 'jpeg', 'polar-ice': 'svg' }
export const logoFile = (id: string) => `/logos/${id}.${OTHER[id] ?? 'png'}`
