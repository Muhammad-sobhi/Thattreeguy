"use client"

import { useEffect, useRef, useState } from "react"
import { ApiImage } from "./api-image"
import { CallLink } from "./call-link"
import { SiteLink } from "./site-link"

export function Services({ services }) {
  const [active, setActive] = useState(services[0])
  const clipRef = useRef(null)

  // The clip of the open service plays only while the panel is near the screen.
  useEffect(() => {
    const clip = clipRef.current
    if (!clip || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) clip.play().catch(() => {})
      else clip.pause()
    }, { rootMargin: "200px" })
    observer.observe(clip)
    return () => observer.disconnect()
  }, [active])

  return (
    <section className="band" id="services">
      <div className="in">
        <p className="eb">Our services</p>
        <h2>Crafting Outdoor Excellence</h2>
        <div className="svc">
          <div>
            {services.map((service, index) => (
              <details key={service.id} name="service" open={index === 0} onToggle={(event) => event.currentTarget.open && setActive(service)}>
                <summary>{service.title}</summary>
                <p>{service.description}</p>
                <ul>{service.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
                <div className="go">
                  {service.page && <SiteLink className="more" href={service.page} aria-label={`Learn more about ${service.name.replace(":", "")}`}>Learn more</SiteLink>}
                  <CallLink />
                </div>
              </details>
            ))}
          </div>
          <figure>
            {active.clip ? (
              <video key={active.clip} ref={clipRef} src={active.clip} poster={active.image} muted loop playsInline preload="none" aria-label={`Illustrated clip: ${active.title}`} />
            ) : (
              active.image && <ApiImage key={active.image} src={active.image} alt={active.title} fill sizes="(max-width: 820px) 100vw, 50vw" />
            )}
            {active.scene && <span className="note">Illustration</span>}
          </figure>
        </div>
      </div>
    </section>
  )
}
