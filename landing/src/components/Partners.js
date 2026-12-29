import { ApiImage } from "./api-image"

const DESIGN_NAMES = ["Mississauga", "Brampton", "Toronto"]

export function Partners({ partners }) {
  return (
    <section className="pt">
      <h2>Professional Certifications & Trusted Partners</h2>
      {partners.length > 0 ? (
        <div className="logos">
          {partners.map(({ id, name, image, url }) => {
            // Loaded early: a logo's width is only known then, and the row must not move under a visitor going to Contact.
            const logo = <ApiImage src={image} alt={name} width={240} height={96} loading="eager" />
            return url ? <a key={id} href={url} target="_blank" rel="noopener noreferrer">{logo}</a> : <span key={id}>{logo}</span>
          })}
        </div>
      ) : (
        <p>{DESIGN_NAMES.map((name) => <span key={name}>{name}</span>)}</p>
      )}
    </section>
  )
}
