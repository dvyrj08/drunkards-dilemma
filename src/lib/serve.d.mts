import type { Brand } from '../types'
export const POUR: string
export function drinkName(b: Pick<Brand, 'id' | 'displayName' | 'category'>, mixer: string): string
export function serveLine(b: Pick<Brand, 'id' | 'displayName' | 'category'>, mixer: string): string
