'use client'

import { useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { playPageSound } from '@/lib/sounds'

let firstMount = true

// why: template.tsx re-mounts on every route change, so this runs once per navigation.
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion()
  useEffect(() => {
    // why: browsers block audio before the first user gesture; the initial load has none.
    if (firstMount) { firstMount = false; return }
    playPageSound()
  }, [])
  if (reduce) return <>{children}</>
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26, mass: 0.8 }}
    >
      {children}
    </motion.div>
  )
}
