"use client"

import { useEffect, useRef } from "react"
import { startFilm } from "@/lib/film-engine"
import { FILM_LENGTH, SCENES, serviceStop } from "@/lib/film-scenes"
import { CallLink } from "./call-link"
import { SiteLink } from "./site-link"

const StartProject = () => <SiteLink className="rust" href="#contact">Start Your Project</SiteLink>

/** The words of one service. `side`: r = right. `isLong`: smaller type for the longest titles. */
function ServiceWords({ service, side = "", isLong }) {
  return (
    <div className={side}>
      <h2 className={isLong ? "lg" : undefined}>{service.name} {service.nickname && <em>{service.nickname}</em>}</h2>
      <p>{service.line}</p>
      <ul>{service.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
      <div className="two">
        <StartProject />
        {service.page && <SiteLink className="glass" href={service.page} aria-label={`Learn more about ${service.name.replace(":", "")}`}>Learn more</SiteLink>}
        <CallLink className="glass" />
      </div>
    </div>
  )
}

/** `services` holds the service of each scene, by scene key (see SERVICE_SCENES). */
export function Film({ services }) {
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const airRef = useRef(null)
  const reelRef = useRef(null)
  const textsRef = useRef(null)

  useEffect(() => startFilm({
    section: sectionRef.current,
    stage: stageRef.current,
    canvas: canvasRef.current,
    airCanvas: airRef.current,
    reel: reelRef.current,
    texts: textsRef.current,
  }), [])

  return (
    <section className="film" id="film" ref={sectionRef} style={{ height: `${FILM_LENGTH + 100}vh` }} aria-label="Our services, as one continuous film">
      {SCENES.filter(({ service }) => service).map(({ service }) => (
        <span key={service} className="an" id={`service-${service}`} style={{ top: `${serviceStop(service)}vh` }} />
      ))}
      <div className="full" ref={stageRef} style={{ backgroundImage: "url(/images/s1.webp)" }}>
        <canvas ref={canvasRef} role="img" aria-label="Illustrated film: a large tree is taken down until the yard is clear, then a scene for each service" />
        <canvas ref={airRef} aria-hidden="true" />
        <div className="reel" ref={reelRef} aria-hidden="true" />
        {/* The order of these blocks is the text number used in WORDS (film-scenes.js) */}
        <div className="say" ref={textsRef}>
          <div className="on">
            <h1 className="badge">Tree Removal, Pruning and Hedge Trimming in Mississauga, Toronto and the GTA</h1>
            <div className="title">Where Nature <em>Meets Design</em></div>
            <p>That Tree Guy Tree Services removes, prunes and looks after trees and hedges across the GTA. ISA certified, fully insured, and we clean up after ourselves.</p>
            <div className="two">
              <StartProject />
              <SiteLink className="glass" href="/portfolio">View Our Work</SiteLink>
              <CallLink className="glass" />
            </div>
            <dl>
              <div><dt>500+</dt><dd>Projects completed</dd></div>
              <div><dt>15+</dt><dd>Years experience</dd></div>
            </dl>
          </div>
          <ServiceWords service={services.removal} />
          <div className="r"><h2>We take them down <em>piece by piece</em></h2></div>
          <div><h2>Rope what <em>needs roping</em></h2></div>
          <div className="c"><h2>Your house, <em>exactly where we found it</em></h2><StartProject /></div>
          <div className="r"><h2>Full <em>cleanup</em></h2></div>
          <ServiceWords service={services.prune} side="r" isLong />
          <ServiceWords service={services.hedge} isLong />
          <ServiceWords service={services.stump} />
          <ServiceWords service={services.storm} side="r" isLong />
          <ServiceWords service={services.health} />
          <ServiceWords service={services.lot} isLong />
        </div>
        <span className="note">Illustration</span>
      </div>
    </section>
  )
}
