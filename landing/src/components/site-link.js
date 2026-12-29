"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

/** A link that works from every page: "#about" means that section of the home page. */
export function SiteLink({ href, children, ...props }) {
  const isHome = usePathname() === "/"
  if (/^(https?:|tel:|mailto:)/.test(href)) return <a href={href} {...props}>{children}</a>
  if (!href.startsWith("#")) return <Link href={href} {...props}>{children}</Link>

  // Next.js does nothing when the address already ends in this section, so scroll back to it here.
  const scrollAgain = () => {
    if (window.location.hash === href) document.getElementById(href.slice(1))?.scrollIntoView()
  }
  return <Link href={isHome ? href : `/${href}`} onClick={isHome ? scrollAgain : undefined} {...props}>{children}</Link>
}
