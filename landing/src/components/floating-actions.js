"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { PRIVACY_URL } from "@/lib/site-content"
import { CallLink } from "./call-link"
import { SiteLink } from "./site-link"
import { BotTrap, useForm } from "./use-form"

const MESSAGES = {
  sent: "Thank you, you are on the list.",
  failed: "Something went wrong. Please try again.",
}

/** The special offer, back-to-top and call buttons. On the home page they wait until the film is over. */
export function FloatingActions() {
  const pathname = usePathname()
  const [isShown, setIsShown] = useState(false)
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  const { status, onSubmit } = useForm("/marketing/subscribe")

  useEffect(() => {
    const update = () => {
      const film = document.getElementById("film")
      setIsShown(!film || film.getBoundingClientRect().bottom < window.innerHeight * 0.5)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [pathname])

  const scrollToTop = () => {
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    window.scrollTo({ top: 0, behavior: isStill ? "auto" : "smooth" })
  }

  return (
    <div className={`site fab ${isShown ? "on" : ""}`}>
      <form className="so" id="special-offer" hidden={!isOfferOpen} onSubmit={onSubmit}>
        <span className="pf">Special Offer!</span>
        <span>Don&apos;t miss our seasonal landscape tips. Join 500+ homeowners.</span>
        <input name="email" type="email" autoComplete="email" required placeholder="Email Address *" aria-label="Email address" />
        <input name="phone" type="tel" autoComplete="tel" maxLength={20} placeholder="Phone Number" aria-label="Phone number" />
        <BotTrap />
        <button disabled={status === "sending"}>{status === "sending" ? "Sending..." : "Subscribe Now"}</button>
        <span className="fine">See our <SiteLink href={PRIVACY_URL}>Privacy Policy</SiteLink>.</span>
        <span role="status">{MESSAGES[status]}</span>
      </form>
      <button type="button" aria-label="Special offer" aria-expanded={isOfferOpen} aria-controls="special-offer" onClick={() => setIsOfferOpen(!isOfferOpen)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M4 7l8 6 8-6" /></svg>
      </button>
      <button type="button" aria-label="Back to top" onClick={scrollToTop}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7" /></svg>
      </button>
      <CallLink className="tap" />
    </div>
  )
}
