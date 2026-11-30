'use client'

import { useState } from 'react'

/**
 * Shows the user's uploaded photo; otherwise a friendly cartoon avatar (DiceBear "avataaars"),
 * seeded by user id so the same person always gets the same face, styled by gender.
 * Falls back to an initial if the avatar service is unreachable.
 */
const FEMALE_HAIR = 'bigHair,bob,bun,curly,curvy,longButNotTooLong,miaWallace,straight01,straight02,straightAndStrand'
const MALE_HAIR = 'shortCurly,shortFlat,shortRound,shortWaved,theCaesar,theCaesarAndSidePart,frizzle,shaggy'

export function avatarUrl(seed: string, gender?: string | null) {
  const g = (gender ?? '').toLowerCase()
  // why: transparent background, every container already paints its own colour (a second square looked broken).
  const params = new URLSearchParams({ seed, mouth: 'smile,twinkle,default', eyes: 'happy,default,wink,hearts', eyebrows: 'default,raisedExcited,defaultNatural' })
  if (g === 'female' || g === 'woman') { params.set('top', FEMALE_HAIR); params.set('facialHairProbability', '0') }
  else if (g === 'male' || g === 'man') { params.set('top', MALE_HAIR); params.set('facialHairProbability', '10') }
  return `https://api.dicebear.com/9.x/avataaars/svg?${params}`
}

export function Avatar({ src, seed, name, gender, className = '' }: { src?: string | null; seed: string; name: string; gender?: string | null; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <span aria-hidden="true" className={`grid place-items-center bg-[#c8ff3d] font-display font-bold ${className}`}>{name.charAt(0) || '?'}</span>
  // eslint-disable-next-line @next/next/no-img-element -- external, already-sized avatars; next/image adds nothing here
  return <img src={src || avatarUrl(seed, gender)} alt={`${name} avatar`} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />
}
