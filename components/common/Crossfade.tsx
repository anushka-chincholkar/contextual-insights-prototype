"use client"

import * as React from "react"
import { motion, useReducedMotion } from "motion/react"

/*
 * Quick-to-full swap (Plan D12, Brief §8 motion): when `swapKey` changes the content fades in
 * place over 240 ms instead of jumping. On first render, and with reduced motion, it just shows.
 */
export function Crossfade({ swapKey, children, className }: { swapKey: string; children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  const [first] = React.useState(swapKey)
  const animate = !reduce && first !== swapKey
  return (
    <motion.div
      key={swapKey}
      className={className}
      initial={animate ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </motion.div>
  )
}
