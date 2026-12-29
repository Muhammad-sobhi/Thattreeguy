"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { REVIEWS_URL } from "@/lib/site-content"
import { CallLink } from "./call-link"
import { Logo } from "./logo"
import { SiteLink } from "./site-link"

const HEADER_HEIGHT = 70

export function Header({ services = [] }) {
  // The menu is white while it lies over the film, which only the home page has.
  const isHome = usePathname() === "/"
  const [isPastFilm, setIsPastFilm] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    const film = document.getElementById("film")
    if (!film) return
    const update = () => setIsPastFilm(film.getBoundingClientRect().bottom < HEADER_HEIGHT)
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [isHome])

  useEffect(() => {
    const closeMenu = (event) => {
      const menu = menuRef.current
      if (!menu?.open) return
      if (event.type === "keydown" ? event.key === "Escape" : !menu.contains(event.target) || event.target.closest("a")) {
        menu.open = false
      }
    }
    document.addEventListener("click", closeMenu)
    document.addEventListener("keydown", closeMenu)
    return () => {
      document.removeEventListener("click", closeMenu)
      document.removeEventListener("keydown", closeMenu)
    }
  }, [])

  return (
    <header className={`site site-header ${isHome && !isPastFilm ? "" : "solid"}`}>
      <Logo href={isHome ? "#top" : "/"} />
      <nav aria-label="Main">
        <details ref={menuRef}>
          <summary>Services</summary>
          <div>
            {services.map((service) => (
              <SiteLink key={service.id} href={service.page || (service.scene ? `#service-${service.scene}` : "#services")}>{service.title}</SiteLink>
            ))}
            <SiteLink href="#services"><b>View all</b></SiteLink>
            <span className="xs">
              <SiteLink href="#about">About</SiteLink>
              <SiteLink href="/portfolio">Work</SiteLink>
              <SiteLink href={REVIEWS_URL}>Reviews</SiteLink>
              <SiteLink href="/blog">Blog</SiteLink>
              <SiteLink href="#contact">Contact</SiteLink>
              <CallLink />
            </span>
          </div>
        </details>
        <SiteLink href="#about">About</SiteLink>
        <SiteLink className="mob" href="/portfolio">Work</SiteLink>
        <SiteLink href={REVIEWS_URL}>Reviews</SiteLink>
        <SiteLink href="/blog">Blog</SiteLink>
        <SiteLink href="#contact">Contact</SiteLink>
      </nav>
      <CallLink />
      <SiteLink className="pill" href="#contact">Get Free Quote</SiteLink>
    </header>
  )
}
