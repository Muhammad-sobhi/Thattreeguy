"use client"

import { useRef, useState } from "react"
import { ApiImage } from "./api-image"

const COLUMNS = 6

// Before-and-after photos are extra wide, so they go two in a row.
const isWide = ({ title }) => /before\s*(and|&|\/)\s*after/i.test(title)

/** Orders the projects and gives each a width that leaves no gap at the end of a row. */
const arrange = (projects) => {
  const wide = projects.filter(isWide)
  const rest = projects.filter((project) => !isWide(project))
  // Three in a row, except that 1 or 2 left over become rows of two.
  const inPairs = rest.length === 1 ? 1 : { 0: 0, 1: 4, 2: 2 }[rest.length % 3]

  return [
    ...wide.map((project, index) => ({ project, wide: true, span: wide.length % 2 && index === wide.length - 1 ? COLUMNS : 3 })),
    ...rest.map((project, index) => ({ project, span: rest.length === 1 ? COLUMNS : index >= rest.length - inPairs ? 3 : 2 })),
  ]
}

export function PortfolioGallery({ projects }) {
  const [category, setCategory] = useState("All")
  const [openIndex, setOpenIndex] = useState(0)
  const dialogRef = useRef(null)

  const categories = ["All", ...new Set(projects.map((project) => project.category).filter(Boolean))]
  const cards = arrange(category === "All" ? projects : projects.filter((project) => project.category === category))
  const open = cards[openIndex]?.project

  const step = (by) => setOpenIndex((index) => (index + by + cards.length) % cards.length)
  const onKeyDown = (event) => {
    if (event.key === "ArrowLeft") step(-1)
    if (event.key === "ArrowRight") step(1)
  }

  return (
    <>
      {categories.length > 2 && (
        <div className="filters" role="group" aria-label="Filter projects">
          {categories.map((name) => (
            <button key={name} type="button" aria-pressed={name === category} onClick={() => { setCategory(name); setOpenIndex(0) }}>{name}</button>
          ))}
        </div>
      )}

      <div className="cards">
        {cards.map(({ project, wide, span }, index) => (
          <figure key={project.id} className={wide ? "wide" : undefined} style={{ "--span": span }}>
            <button type="button" aria-label={`Enlarge: ${project.title}`} onClick={() => { setOpenIndex(index); dialogRef.current.showModal() }}>
              <ApiImage src={project.image} alt={project.title} width={1200} height={wide ? 370 : 800} sizes={`(max-width: 560px) 100vw, ${span === 2 ? "(max-width: 900px) 50vw, 33vw" : "50vw"}`} />
            </button>
            <figcaption><small>{project.category}</small>{project.title}</figcaption>
          </figure>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        className="lightbox"
        aria-label="Project photo"
        onKeyDown={onKeyDown}
        onClick={(event) => event.target === event.currentTarget && dialogRef.current.close()}
      >
        {open && (
          <>
            <div className="photo"><ApiImage key={open.id} src={open.image} alt={open.title} fill sizes="100vw" /></div>
            <div className="bar">
              <button type="button" onClick={() => step(-1)} aria-label="Previous photo">&#8592;</button>
              <p aria-live="polite">{open.title} <small>{openIndex + 1} / {cards.length}</small></p>
              <button type="button" onClick={() => step(1)} aria-label="Next photo">&#8594;</button>
              <button type="button" onClick={() => dialogRef.current.close()} aria-label="Close">&#10005;</button>
            </div>
          </>
        )}
      </dialog>
    </>
  )
}
