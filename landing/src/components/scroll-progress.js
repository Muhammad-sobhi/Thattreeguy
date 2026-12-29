"use client"

import { useEffect, useRef } from "react"

export function ScrollProgress() {
  const barRef = useRef(null)

  useEffect(() => {
    const bar = barRef.current
    const update = () => {
      const distance = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      bar.style.transform = `scaleX(${window.scrollY / distance})`
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  return <div className="site prog" ref={barRef} aria-hidden="true" />
}
