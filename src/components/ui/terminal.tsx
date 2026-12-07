"use client"

import { motion, useReducedMotion } from "motion/react"
import { useEffect, useRef, useState, type ReactNode } from "react"

import { cn } from "@/lib/utils"

// After Magic UI's Terminal: a macOS-style window whose lines type themselves in.
// Adapted for lines that arrive live (from a stream): each new line types out on mount,
// fast (8 ms a character), and the window keeps the latest line in view.

export function Terminal({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  const bodyRef = useRef<HTMLDivElement>(null)

  // Scroll to the newest line whenever lines are added or typed.
  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const observer = new MutationObserver(() => body.scrollTo({ top: body.scrollHeight }))
    observer.observe(body, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [])

  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-[#0c0c0f] shadow-2xl shadow-black/40", className)}>
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="size-2.5 rounded-full bg-red-500/80" />
        <span className="size-2.5 rounded-full bg-yellow-500/80" />
        <span className="size-2.5 rounded-full bg-green-500/80" />
        {title && <span className="ml-3 font-mono text-xs text-muted-foreground">{title}</span>}
      </div>
      <div ref={bodyRef} className="max-h-[420px] min-h-[320px] overflow-y-auto p-4 font-mono text-[13px] leading-6">
        {children}
      </div>
    </div>
  )
}

export function TypingLine({ text, className, speedMs = 8 }: { text: string; className?: string; speedMs?: number }) {
  const reduced = useReducedMotion()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (reduced) return
    const timer = setInterval(() => {
      setCount((n) => {
        if (n >= text.length) clearInterval(timer)
        return Math.min(n + 2, text.length)
      })
    }, speedMs)
    return () => clearInterval(timer)
  }, [text, speedMs, reduced])

  const shown = reduced ? text : text.slice(0, count)
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }} className={cn("whitespace-pre-wrap", className)}>
      {shown}
    </motion.div>
  )
}
