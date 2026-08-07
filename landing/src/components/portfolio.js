"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import Image from "next/image"
import { fetchData, getImageUrl } from "../../lib/api"
import { X, ChevronLeft, ChevronRight, ZoomIn } from "lucide-react"

export default function Portfolio() {
  const [isVisible, setIsVisible] = useState(false)
  const [filter, setFilter] = useState("All")
  const [projects, setProjects] = useState([])
  const [lightbox, setLightbox] = useState({ open: false, index: 0 })
  const sectionRef = useRef(null)

  useEffect(() => {
    async function getProjects() {
      const data = await fetchData("/portfolio")
      if (Array.isArray(data)) setProjects(data)
    }
    getProjects()
  }, [])

  const categories = ["All", ...new Set(projects.map(p => p.category))]

  const filteredProjects = projects.filter(p =>
    filter === "All" || p.category === filter
  )

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setIsVisible(true) },
      { threshold: 0.1 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  // Open lightbox at specific index
  const openLightbox = (index) => {
    setLightbox({ open: true, index })
    document.body.style.overflow = 'hidden'
  }

  // Close lightbox
  const closeLightbox = () => {
    setLightbox({ open: false, index: 0 })
    document.body.style.overflow = ''
  }

  // Navigate lightbox
  const prevImage = useCallback(() => {
    setLightbox(prev => ({
      ...prev,
      index: (prev.index - 1 + filteredProjects.length) % filteredProjects.length
    }))
  }, [filteredProjects.length])

  const nextImage = useCallback(() => {
    setLightbox(prev => ({
      ...prev,
      index: (prev.index + 1) % filteredProjects.length
    }))
  }, [filteredProjects.length])

  // Keyboard navigation
  useEffect(() => {
    if (!lightbox.open) return
    const handleKey = (e) => {
      if (e.key === 'ArrowLeft') prevImage()
      if (e.key === 'ArrowRight') nextImage()
      if (e.key === 'Escape') closeLightbox()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [lightbox.open, prevImage, nextImage])

  const currentProject = filteredProjects[lightbox.index]

  return (
    <section id="portfolio" ref={sectionRef} className="relative py-24 lg:py-32 bg-card">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">

        {/* HEADER */}
        <div className={`flex flex-col md:flex-row md:items-end md:justify-between gap-8 mb-12 transition-all duration-700 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"}`}>
          <div>
            <span className="text-sm font-medium uppercase tracking-widest text-primary">Portfolio</span>
            <h2 className="mt-4 font-serif text-4xl md:text-5xl font-medium tracking-tight text-foreground">Our Recent Work</h2>
          </div>

          {/* FILTER BUTTONS */}
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`px-4 py-2 text-sm font-medium rounded-sm transition-all duration-300 ${
                  filter === cat
                    ? "bg-primary text-primary-foreground"
                    : "bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* PORTFOLIO GRID */}
        {filteredProjects.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((project, index) => (
              <div
                key={project.id}
                onClick={() => openLightbox(index)}
                className={`group relative cursor-pointer rounded-2xl overflow-hidden bg-muted transition-all duration-700 hover:shadow-2xl hover:-translate-y-2 shadow-md ${
                  isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
                }`}
                style={{ transitionDelay: `${index * 80}ms` }}
              >
                {/* IMAGE — full visible, no aggressive crop */}
               <div className="relative w-full aspect-[2/1] overflow-hidden">

                  <Image
                    src={getImageUrl(project.image_path) || "/placeholder.svg"}
                    alt={project.title}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />

                  {/* Hover overlay */}
                  <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/40 transition-all duration-500 flex items-center justify-center">
                    <div className="opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-75 group-hover:scale-100">
                      <div className="bg-white/90 backdrop-blur-sm rounded-full p-4 shadow-xl">
                        <ZoomIn className="h-6 w-6 text-foreground" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* CARD INFO */}
                <div className="p-5 bg-card">
  			<span className="text-[10px] font-black uppercase tracking-widest text-primary">{project.category}</span>
  			<h3 className="mt-1 font-serif text-xl font-medium text-foreground">{project.title}</h3>
		</div>

                {/* Image counter badge */}
                <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full">
                  {index + 1} / {filteredProjects.length}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-24 text-center text-muted-foreground border border-dashed rounded-sm">
            No projects found.
          </div>
        )}
      </div>

      {/* ── LIGHTBOX ── */}
      {lightbox.open && currentProject && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col"
          onClick={closeLightbox}
        >
          {/* TOP BAR */}
          <div
            className="flex items-center justify-between px-6 py-4 flex-shrink-0"
            onClick={e => e.stopPropagation()}
          >
            <div>
              <p className="text-white/50 text-xs uppercase tracking-widest font-medium">{currentProject.category}</p>
              <h3 className="text-white font-serif text-xl mt-0.5">{currentProject.title}</h3>
            </div>
            <div className="flex items-center gap-4">
              {/* Counter */}
              <span className="text-white/40 text-sm font-medium tabular-nums">
                {lightbox.index + 1} <span className="text-white/20">/</span> {filteredProjects.length}
              </span>
              {/* Close */}
              <button
                onClick={closeLightbox}
                className="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
              >
                <X className="h-5 w-5 text-white" />
              </button>
            </div>
          </div>

          {/* IMAGE AREA */}
          <div
            className="flex-1 flex items-center justify-center relative px-16 pb-2 min-h-0"
            onClick={e => e.stopPropagation()}
          >
            {/* Prev Arrow */}
            <button
              onClick={prevImage}
              className="absolute left-4 z-10 h-12 w-12 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-all hover:scale-110 group"
            >
              <ChevronLeft className="h-6 w-6 text-white group-hover:text-white" />
            </button>

            {/* Image */}
           <div className="relative w-full h-full max-w-6xl" style={{ minHeight: '60vh' }}>

              <Image
                key={currentProject.id}
                src={getImageUrl(currentProject.image_path) || "/placeholder.svg"}
                alt={currentProject.title}
                fill
                unoptimized
                sizes="100vw"
                className="object-contain"
                priority
              />
            </div>

            {/* Next Arrow */}
            <button
              onClick={nextImage}
              className="absolute right-4 z-10 h-12 w-12 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-all hover:scale-110 group"
            >
              <ChevronRight className="h-6 w-6 text-white group-hover:text-white" />
            </button>
          </div>

          {/* THUMBNAIL STRIP */}
          <div
            className="flex-shrink-0 pb-6 px-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex gap-2 justify-center overflow-x-auto pb-1">
              {filteredProjects.map((project, index) => (
                <button
                  key={project.id}
                  onClick={() => setLightbox(prev => ({ ...prev, index }))}
                  className={`relative flex-shrink-0 w-16 h-12 rounded overflow-hidden transition-all duration-200 ${
                    index === lightbox.index
                      ? 'ring-2 ring-primary opacity-100 scale-105'
                      : 'opacity-40 hover:opacity-70'
                  }`}
                >
                  <Image
                    src={getImageUrl(project.image_path) || "/placeholder.svg"}
                    alt={project.title}
                    fill
                    unoptimized
                    sizes="64px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
            <p className="text-center text-white/30 text-[10px] uppercase tracking-widest mt-3 font-medium">
              Use ← → arrow keys to navigate · ESC to close
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
