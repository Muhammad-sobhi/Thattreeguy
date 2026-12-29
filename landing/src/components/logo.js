import { SiteLink } from "./site-link"

/** The leaf and the full business name, as shown in the header and the footer. */
export function Logo({ href }) {
  return (
    <SiteLink className="logo pf" href={href} aria-label="That Tree Guy Tree Services, home">
      <i /><span>That Tree Guy <span>Tree Services</span></span>
    </SiteLink>
  )
}
