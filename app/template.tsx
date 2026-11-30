'use client'

import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { playPageSound } from '@/lib/sounds'

let firstMount = true

/**
 * Route transition. template.tsx re-mounts on every navigation, so this runs once per page change:
 *  - the page tilts up from slightly below, like a card being laid on the table (3D, but short and calm)
 *  - a tomato panel wipes away on top, echoing the brand's flat, bordered look
 *  - a soft whoosh plays (skipped on first load: browsers block audio before a user gesture)
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion()
  // why: `perspective`/`transform` on an ancestor breaks position:fixed children (match overlay, sticky bars),
  // so 3D styles exist only while the entrance animation is running.
  const [animating, setAnimating] = useState(true)

  useEffect(() => {
    if (firstMount) { firstMount = false; return }
    playPageSound()
  }, [])

  if (reduce) return <>{children}</>
  return (
    <div style={animating ? { perspective: 1400, perspectiveOrigin: '50% 0%' } : undefined}>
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
