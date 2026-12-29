import { Phone } from "lucide-react"
import { CONTACT } from "@/lib/site-content"

/** The phone number as a link that starts the call. */
export function CallLink({ className = "call" }) {
  return (
    <a className={className} href={CONTACT.phoneLink} aria-label={`Call ${CONTACT.phone}`}>
      <Phone aria-hidden="true" />
      <span>{CONTACT.phone}</span>
    </a>
  )
}
