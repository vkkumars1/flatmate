'use client'
// Avatar image for a user. It shows the uploaded photo if there is one. Otherwise it shows a
// friendly cartoon face from DiceBear ("avataaars"), seeded by user id so the same person always
// gets the same face, styled by gender. If DiceBear cannot be reached, it shows the first letter of the name.

import { useState } from 'react'

// Hair styles picked from when the user is a woman or a man.
const FEMALE_HAIR =
  'bigHair,bob,bun,curly,curvy,longButNotTooLong,miaWallace,straight01,straight02,straightAndStrand'
const MALE_HAIR = 'shortCurly,shortFlat,shortRound,shortWaved,theCaesar,theCaesarAndSidePart,frizzle,shaggy'

/** Builds the DiceBear avatar URL for a seed, with hair and facial hair based on gender. */
export function avatarUrl(seed: string, gender?: string | null) {
  const g = (gender ?? '').toLowerCase()
  // No background color is set, so it stays transparent. Every container already paints its own color,
  // and a second colored square looked broken.
  const params = new URLSearchParams({
    seed,
    mouth: 'smile,twinkle,default',
    eyes: 'happy,default,wink,hearts',
    eyebrows: 'default,raisedExcited,defaultNatural',
  })
  if (g === 'female' || g === 'woman') {
    params.set('top', FEMALE_HAIR)
    params.set('facialHairProbability', '0')
  } else if (g === 'male' || g === 'man') {
    params.set('top', MALE_HAIR)
    params.set('facialHairProbability', '10')
  }
  return `https://api.dicebear.com/9.x/avataaars/svg?${params}`
}

/** Shows the photo or DiceBear avatar, and switches to a letter tile if the image fails to load. */
export function Avatar({
  src,
  seed,
  name,
  gender,
  className = '',
}: {
  src?: string | null
  seed: string
  name: string
  gender?: string | null
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  // Image failed to load, so show the first letter of the name instead.
  if (failed)
    return (
      <span
        aria-hidden="true"
        className={`grid place-items-center bg-[#c8ff3d] font-display font-bold ${className}`}
      >
        {name.charAt(0) || '?'}
      </span>
    )
  // eslint-disable-next-line @next/next/no-img-element -- external, already-sized avatars; next/image adds nothing here
  return (
    <img
      src={src || avatarUrl(seed, gender)}
      alt={`${name} avatar`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  )
}
