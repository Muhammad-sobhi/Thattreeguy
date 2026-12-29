"use client"

import { useEffect, useRef } from "react"
import { Facebook, Instagram, Linkedin, Twitter } from "lucide-react"
import { BUSINESS_NAME, PRIVACY_URL, REVIEWS_URL } from "@/lib/site-content"
import { CallLink } from "./call-link"
import { Logo } from "./logo"
import { SiteLink } from "./site-link"
import { BotTrap, useForm } from "./use-form"

const COLUMNS = {
  Services: [
    ["Tree Removal", "/services/tree-removal"],
    ["Tree Pruning and Trimming", "#services"],
    ["Hedge Trimming", "#services"],
    ["Stump Grinding", "#services"],
    ["Emergency Tree Service", "#services"],
    ["Tree Health Check", "#services"],
    ["Lot Clearing", "#services"],
  ],
  Company: [
    ["About Us", "#about"],
    ["Our Team", "#about"],
    ["Portfolio", "/portfolio"],
    ["Reviews", REVIEWS_URL],
    ["Careers", "#contact"],
  ],
  Resources: [
    ["Tree Care Tips", "/blog"],
    ["Blog", "/blog"],
    ["Privacy Policy", PRIVACY_URL],
  ],
}

const SERVICE_AREAS = ["Toronto", "Oakville", "Mississauga", "Burlington", "Hamilton"]

const SOCIAL_LINKS = [
  ["Facebook", "social_facebook", Facebook],
  ["Instagram", "social_instagram", Instagram],
  ["Twitter", "social_twitter", Twitter],
  ["LinkedIn", "social_linkedin", Linkedin],
]

const NEWSLETTER_MESSAGES = {
  sent: "Thank you, you are subscribed.",
  failed: "Something went wrong. Please try again.",
}

function Newsletter() {
  const { status, onSubmit } = useForm("/marketing/subscribe")

  return (
    <div className="nl pad">
      <div className="in">
        <div>
          <p className="pf">Stay Rooted in the Know</p>
          <p className="sub">Subscribe for seasonal tips and landscaping inspiration delivered to your inbox.</p>
        </div>
        <form onSubmit={onSubmit}>
          <input name="email" type="email" autoComplete="email" required placeholder="Enter your email" aria-label="Enter your email" />
          <BotTrap />
          <button disabled={status === "sending"}>{status === "sending" ? "Sending..." : "Subscribe"}</button>
          <span role="status">{NEWSLETTER_MESSAGES[status]}</span>
        </form>
      </div>
    </div>
  )
}

/** The name across the whole page, rising as it scrolls into view. */
function BigName() {
  const ref = useRef(null)

  useEffect(() => {
    const name = ref.current
    const update = () => {
      const { top } = name.getBoundingClientRect()
      const offset = Math.min(1, Math.max(0, top / window.innerHeight)) * 30
      name.style.setProperty("--y", `${offset.toFixed(1)}%`)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])

  return <div className="big" ref={ref} aria-hidden="true"><b>THAT TREE GUY</b></div>
}

export function Footer({ settings = {} }) {
  const socialLinks = SOCIAL_LINKS.filter(([, key]) => /^https?:\/\//i.test(settings[key]))

  return (
    <footer className="site">
      <Newsletter />
      <div className="pad">
        <div className="in fc">
          <div>
            <Logo href="/" />
            <p className="sub">Tree removal, pruning, hedge trimming and stump grinding across the GTA.</p>
            <CallLink />
            {socialLinks.length > 0 && (
              <div className="social">
                {socialLinks.map(([name, key, Icon]) => (
                  <a key={name} href={settings[key]} target="_blank" rel="noopener noreferrer" aria-label={name}><Icon /></a>
                ))}
              </div>
            )}
          </div>
          {Object.entries(COLUMNS).map(([title, links]) => (
            <div key={title}>
              <h3>{title}</h3>
              {links.map(([label, href]) => <SiteLink key={label} href={href}>{label}</SiteLink>)}
            </div>
          ))}
          <div>
            <h3>Service Areas</h3>
            <ul>{SERVICE_AREAS.map((area) => <li key={area}>{area}</li>)}</ul>
          </div>
        </div>
      </div>
      <BigName />
      <p className="end">
        &copy; {new Date().getFullYear()} {BUSINESS_NAME}. The film and drag scene are illustrations made with AI. Portfolio photos and the photo of Muha are real.
      </p>
    </footer>
  )
}
