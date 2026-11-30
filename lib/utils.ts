// Small shared helpers for the UI.
// Right now it only holds cn(), which joins Tailwind class names cleanly.

import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Joins class names and lets later Tailwind classes win over earlier ones.
 * Example: cn('p-2', isBig && 'p-4') gives 'p-4' when isBig is true.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
