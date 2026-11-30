'use client'
// Page transition for every route. It animates each new page in and plays a short sound.

import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { playPageSound } from '@/lib/sounds'

// True only for the very first page load in this browser tab.
let firstMount = true

/**
 * Route transition. Next.js mounts template.tsx again on every navigation, so this runs once per page change.
 * The page tilts up from slightly below, like a card laid on a table. It is 3D, but short and calm.
 * A tomato colored panel wipes away on top, to match the flat, bordered brand look.
 * A soft whoosh plays. It is skipped on first load, because browsers block audio before the user clicks anything.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion()
  // A `perspective` or `transform` on a parent breaks position:fixed children, like the match overlay
  // and sticky bars. So the 3D styles are only applied while the entrance animation is running.
  const [animating, setAnimating] = useState(true)

  // Play the page sound on every navigation except the first page load.
  useEffect(() => {
    if (firstMount) {
      firstMount = false
      return
    }
    playPageSound()
  }, [])

  // Users who prefer reduced motion get the page with no animation.
  if (reduce) return <>{children}</>
  return (
    <div style={animating ? { perspective: 1400, perspectiveOrigin: '50% 0%' } : undefined}>
      {/* Tomato panel that wipes up and away */}
      {animating && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] bg-[#ff4d2e]"
          style={{ transformOrigin: '50% 0%' }}
          initial={{ scaleY: 1 }}
          animate={{ scaleY: 0 }}
          transition={{ duration: 0.42, ease: [0.76, 0, 0.24, 1] }}
        />
      )}
      {/* The page itself, tilting up into place */}
      <motion.div
        style={animating ? { transformOrigin: '50% 0%', transformStyle: 'preserve-3d' } : undefined}
        initial={{ opacity: 0, rotateX: 9, y: 36, scale: 0.97 }}
        animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 170, damping: 22, mass: 0.9, delay: 0.08 }}
        onAnimationComplete={() => setAnimating(false)}
      >
        {children}
      </motion.div>
    </div>
  )
}
