"use client"

import { CONTACT, PRIVACY_URL } from "@/lib/site-content"
import { SiteLink } from "./site-link"
import { BotTrap, useForm } from "./use-form"

const SERVICES = [
  "Tree Removal",
  "Tree Pruning / Trimming",
  "Stump Grinding",
  "Tree Planting",
  "Emergency Service",
  "Lot Clearing",
  "Crown Reduction",
  "Cable and Bracing",
  "Tree Health Assessment",
  "Hedge Trimming",
  "Other",
]

// The estimate puts the request in the dashboard's schedule. Optional fields left empty are not sent.
const toLead = (fields) => ({
  ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== "")),
  create_estimate: true,
})

function RequestForm() {
  const { status, setStatus, onSubmit } = useForm("/leads", toLead)

  if (status === "sent") {
    return (
      <div className="thanks" role="status">
        <h3 className="pf">Thank you!</h3>
        <p>We have your request and will contact you shortly.</p>
        <button type="button" onClick={() => setStatus("idle")}>Send another request</button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit}>
      <label>Full Name *<input name="full_name" autoComplete="name" maxLength={255} required /></label>
      <label>Phone *<input name="phone" type="tel" autoComplete="tel" maxLength={30} required /></label>
      <label>City *<input name="city" autoComplete="address-level2" maxLength={100} required /></label>
      <label>Email<input name="email" type="email" autoComplete="email" /></label>
      <label className="w">Address *<input name="address" autoComplete="street-address" required /></label>
      <label className="w">
        Select a service *
        <select name="service_type" defaultValue="" required>
          <option value="" disabled>Choose a service</option>
          {SERVICES.map((service) => <option key={service}>{service}</option>)}
        </select>
      </label>
      <label>Preferred Date<input name="preferred_date" type="date" onFocus={(event) => { event.target.min = new Date().toLocaleDateString("en-CA") }} /></label>
      <label>Preferred Time<input name="availability_time" type="time" /></label>
      <label className="w">Project Details<textarea name="description" /></label>
      <BotTrap />
      <button className="w" disabled={status === "sending"}>{status === "sending" ? "Sending..." : "Send Request"}</button>
      <p className="w fine">We only use your details to answer your request. See our <SiteLink href={PRIVACY_URL}>Privacy Policy</SiteLink>.</p>
      {status === "failed" && (
        <p className="w error" role="alert">
          Your request was not sent. Please try again, or call us at <a href={CONTACT.phoneLink}>{CONTACT.phone}</a>.
        </p>
      )}
    </form>
  )
}

export function Contact() {
  return (
    <section className="band ct" id="contact">
      <div className="in">
        <div className="hd">
          <p className="eb">Get in touch</p>
          <h2>Let&apos;s Start Planning</h2>
          <p>Ready to transform your outdoor space? Get a free consultation.</p>
        </div>
        <div className="gr">
          <address>
            <div><h3>Our base (service at your property only)</h3><p>{CONTACT.address}</p></div>
            <div><h3>Call Us</h3><a href={CONTACT.phoneLink}>{CONTACT.phone}</a></div>
            <div><h3>Email Us</h3><a href={`mailto:${CONTACT.email.toLowerCase()}`}>{CONTACT.email}</a></div>
            <div><h3>Hours</h3>{CONTACT.hours.map((line) => <p key={line}>{line}</p>)}</div>
          </address>
          <RequestForm />
        </div>
      </div>
    </section>
  )
}
