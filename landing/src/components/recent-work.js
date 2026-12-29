import { ApiImage } from "./api-image"
import { SiteLink } from "./site-link"

// The jobs picked in the design, used until projects are marked as featured in the dashboard.
const DESIGN_PICKS = [3, 4, 7]

const pickProjects = (projects) => {
  const featured = projects.filter(({ isFeatured }) => isFeatured)
  if (featured.length) return featured.slice(0, 3)
  return projects.length > Math.max(...DESIGN_PICKS) ? DESIGN_PICKS.map((index) => projects[index]) : projects.slice(0, 3)
}

export function RecentWork({ projects }) {
  return (
    <section className="band wk">
      <div className="in">
        <p className="eb">Portfolio</p>
        <h2>Our Recent Work</h2>
        <p>Photos from our own jobs.</p>
        <div className="row">
          {pickProjects(projects).map(({ id, title, category, image }) => (
            <figure className="c" key={id}>
              <ApiImage src={image} alt={title} width={800} height={400} sizes="(max-width: 820px) 100vw, 33vw" />
              <figcaption><small>{category}</small>{title}</figcaption>
            </figure>
          ))}
        </div>
        <SiteLink className="rust" href="/portfolio">View Our Work</SiteLink>
      </div>
    </section>
  )
}
