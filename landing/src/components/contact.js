"use client"

import React, { useEffect, useRef, useState } from "react"
import { MapPin, Phone, Mail, Clock, Send, CheckCircle, Calendar, ChevronLeft, ChevronRight } from "lucide-react"

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const DAYS = ["Su","Mo","Tu","We","Th","Fr","Sa"]

function CalendarPicker({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(() => {
    const n = new Date()
    return new Date(n.getFullYear(), n.getMonth(), 1)
  })
  const ref = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const y = cursor.getFullYear()
  const m = cursor.getMonth()
  const firstDay = new Date(y, m, 1).getDay()
  const daysInMonth = new Date(y, m + 1, 0).getDate()

  const pickDay = (d) => {
    const picked = new Date(y, m, d)
    onChange(picked.toISOString().split("T")[0])
    setOpen(false)
  }

  const displayLabel = value
    ? new Date(value + "T00:00:00").toLocaleDateString("en-CA", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Pick a date..."

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="input w-full flex items-center gap-2 text-left"
        style={{ cursor: "pointer" }}
      >
        <Calendar className="h-4 w-4 shrink-0 opacity-40" />
        <span className={value ? "" : "text-muted-foreground"}>{displayLabel}</span>
      </button>

      {open && (
        <div
          className="absolute z-50 mt-1 bg-card border rounded-sm shadow-xl p-4"
          style={{ width: "288px", top: "100%", left: 0 }}
        >
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setCursor(new Date(y, m - 1, 1))}
              className="p-1 rounded-sm hover:bg-muted text-muted-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium">{MONTHS[m]} {y}</span>
            <button
              type="button"
              onClick={() => setCursor(new Date(y, m + 1, 1))}
              className="p-1 rounded-sm hover:bg-muted text-muted-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 mb-1">
            {DAYS.map((d) => (
              <div key={d} className="text-center text-xs text-muted-foreground py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-1">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={"e" + i} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const d = i + 1
              const date = new Date(y, m, d)
              const isPast = date < today
              const isSel = value && new Date(value + "T00:00:00").toDateString() === date.toDateString()
              const isToday = date.toDateString() === today.toDateString()
              return (
                <button
                  key={d}
                  type="button"
                  disabled={isPast}
                  onClick={() => pickDay(d)}
                  className={[
                    "text-sm text-center py-1.5 rounded-sm transition-colors",
                    isPast ? "text-muted-foreground opacity-30 cursor-default" : "hover:bg-muted cursor-pointer",
                    isSel ? "bg-primary text-white hover:bg-primary" : "",
                    isToday && !isSel ? "font-semibold text-primary" : "",
                  ].join(" ")}
                >
                  {d}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function Contact() {
  const [isVisible, setIsVisible] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const sectionRef = useRef(null)

  const [formState, setFormState] = useState({
    full_name: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    service_type: "",
    description: "",
    preferred_date: "",
    availability_time: "",
  })

  const services = [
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

  useEffect(() => {
    if (window.location.hash === "#contact") {
      setIsVisible(true)
      const attempts = [300, 800, 1500]
      attempts.forEach((delay) => {
        setTimeout(() => {
          sectionRef.current?.scrollIntoView({ behavior: "smooth" })
        }, delay)
      })
    }
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setIsVisible(true),
      { threshold: 0.1 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  const set = (field) => (e) => setFormState({ ...formState, [field]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSubmitting(true)
    try {
      const payload = { 
        ...formState,
        create_estimate: true 
      }
      if (!payload.preferred_date) delete payload.preferred_date

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.thattreeguyts.com"}/api/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) throw new Error("Submission failed")

      setIsSubmitted(true)
      setFormState({
        full_name: "",
        phone: "",
        email: "",
        city: "",
        address: "",
        service_type: "",
        description: "",
        preferred_date: "",
        availability_time: "",
      })
      setTimeout(() => setIsSubmitted(false), 5000)
    } catch (err) {
      alert("Something went wrong. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section id="contact" ref={sectionRef} className="relative py-24 lg:py-32 bg-background">
      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
        <div className={`text-center max-w-2xl mx-auto mb-16 transition-all duration-700 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"}`}>
          <span className="text-sm font-medium uppercase tracking-widest text-primary">Get In Touch</span>
          <h2 className="mt-4 font-serif text-4xl md:text-5xl font-medium">Let's Start Planning</h2>
          <p className="mt-6 text-lg text-muted-foreground">Ready to transform your outdoor space? Get a free consultation.</p>
        </div>

        <div className="grid lg:grid-cols-5 gap-12 lg:gap-16">
          <div className={`lg:col-span-2 space-y-8 transition-all duration-700 delay-200 ${isVisible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-10"}`}>
            {[
              { icon: MapPin, title: "Visit Us", details: ["66 Minnewawa Rd, Mississauga, ON L5G 1C7"] },
              { icon: Phone, title: "Call Us", details: ["+1647-712-2074"] },
              { icon: Mail, title: "Email Us", details: ["Muha@Thattreeguyts.com"] },
              { icon: Clock, title: "Hours", details: ["Mon-Sat: 8am - 9pm"] },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div key={item.title} className="flex gap-4">
                  <div className="h-12 w-12 rounded-sm bg-primary/10 flex items-center justify-center text-primary"><Icon className="h-5 w-5" /></div>
                  <div>
                    <h3 className="font-semibold">{item.title}</h3>
                    {item.details.map((d) => (<p key={d} className="text-muted-foreground text-sm">{d}</p>))}
                  </div>
                </div>
              )
            })}
          </div>

          <div className={`lg:col-span-3 transition-all duration-700 delay-300 ${isVisible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-10"}`}>
            <div className="bg-card rounded-sm p-8 md:p-10 shadow-xl border">
              {isSubmitted ? (
                <div className="flex flex-col items-center py-12">
                  <CheckCircle className="h-10 w-10 text-primary mb-4" />
                  <h4 className="text-xl font-semibold">Thank You!</h4>
                  <p className="text-muted-foreground">We will contact you shortly.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <input required placeholder="Full Name *" value={formState.full_name} onChange={set("full_name")} className="input" />
                    <input required placeholder="Phone *" value={formState.phone} onChange={set("phone")} className="input" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <input required placeholder="City *" value={formState.city} onChange={set("city")} className="input" />
                    <input placeholder="Email" type="email" value={formState.email} onChange={set("email")} className="input" />
                  </div>
                  <input required placeholder="Address *" value={formState.address} onChange={set("address")} className="input w-full" />
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <select required value={formState.service_type} onChange={set("service_type")} className="input">
                      <option value="">Select a service *</option>
                      {services.map((s) => (<option key={s} value={s}>{s}</option>))}
                    </select>

                    <div>
                      <p className="text-xs text-muted-foreground mb-1.5">Preferred Date</p>
                      <CalendarPicker value={formState.preferred_date} onChange={(date) => setFormState({ ...formState, preferred_date: date })} />
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground mb-1.5">Preferred Time</p>
                      <input type="time" value={formState.availability_time} onChange={set("availability_time")} className="input w-full" />
                    </div>
                  </div>

                  <textarea rows={4} placeholder="Project Details" value={formState.description} onChange={set("description")} className="input resize-none w-full" />
                  <button disabled={isSubmitting} className="w-full bg-primary text-white py-4 rounded-sm flex items-center justify-center gap-2 disabled:opacity-50">
                    {isSubmitting ? "Sending..." : "Send Request"}
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
