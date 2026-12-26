"use client"

import { useState, useEffect, useRef } from "react"
import { Mail, X } from "lucide-react"

export function FloatingSubscribe() {
  const [isOpen, setIsOpen] = useState(false)
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const isTyping = useRef(false)
  const intervalRef = useRef(null)

  const startInterval = () => {
    // Clear any existing interval first
    if (intervalRef.current) clearInterval(intervalRef.current)

    intervalRef.current = setInterval(() => {
      // Only open if user is not currently typing and not submitted
      if (!isTyping.current && !submitted) {
        setIsOpen(true)

        // Auto-close after 6 seconds if still not typing
        setTimeout(() => {
          if (!isTyping.current) {
            setIsOpen(false)
          }
        }, 6000)
      }
    }, 20000)
  }

  useEffect(() => {
    if (submitted) return

    // First pop-up after 8 seconds
    const firstTimer = setTimeout(() => {
      if (!isTyping.current) {
        setIsOpen(true)
        setTimeout(() => {
          if (!isTyping.current) setIsOpen(false)
        }, 6000)
      }
      // Then every 20 seconds after that
      startInterval()
    }, 8000)

    return () => {
      clearTimeout(firstTimer)
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [submitted])

  // When user starts typing, mark as typing (keeps panel open)
  const handleInputChange = (setter) => (e) => {
    isTyping.current = true
    setter(e.target.value)
  }

  // When user leaves a field with no content, mark as not typing
  const handleBlur = () => {
    if (!email && !phone) {
      isTyping.current = false
    }
  }

  // Manual close — resets typing flag
  const handleClose = () => {
    setIsOpen(false)
    isTyping.current = false
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.thattreeguyts.com"}/api/marketing/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ email, phone }),
      })
      if (!response.ok) throw new Error("Subscription failed")
      setSubmitted(true)
      isTyping.current = false
      if (intervalRef.current) clearInterval(intervalRef.current)
      setTimeout(() => {
        setIsOpen(false)
        setSubmitted(false)
        setEmail("")
        setPhone("")
      }, 2500)
    } catch (err) {
      alert("Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-24 right-8 z-[60] flex h-12 w-12 items-center justify-center rounded-full bg-[#1e3a2f] text-white shadow-2xl transition-all duration-300 hover:scale-110 subscribe-attention"
        aria-label="Subscribe"
      >
        <Mail className="h-5 w-5" />
        <span className="absolute top-0 right-0 h-3 w-3 rounded-full bg-red-500 border-2 border-[#1e3a2f]" />
      </button>

      {/* Form Panel */}
      <div
        className={`fixed bottom-24 right-24 z-[70] w-[270px] transition-all duration-500 ease-in-out transform ${
          isOpen ? "translate-x-0 opacity-100" : "translate-x-10 opacity-0 pointer-events-none"
        }`}
      >
        <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-2xl relative text-gray-900">
          <button
            onClick={handleClose}
            className="absolute top-2 right-2 p-1 text-gray-400 hover:text-black"
          >
            <X className="h-4 w-4" />
          </button>

          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div>
                <h4 className="font-serif text-base font-semibold text-[#1e3a2f]">Special Offer!</h4>
                <p className="text-[11px] text-gray-500 leading-tight mt-0.5">
                  Don't miss our seasonal landscape tips. Join 500+ homeowners.
                </p>
              </div>
              <input
                type="email"
                required
                placeholder="Email Address *"
                value={email}
                onChange={handleInputChange(setEmail)}
                onBlur={handleBlur}
                className="w-full px-3 py-2 text-xs rounded-md border border-gray-300 outline-none focus:ring-1 focus:ring-[#1e3a2f]"
              />
              <input
                type="tel"
                placeholder="Phone Number"
                value={phone}
                onChange={handleInputChange(setPhone)}
                onBlur={handleBlur}
                className="w-full px-3 py-2 text-xs rounded-md border border-gray-300 outline-none focus:ring-1 focus:ring-[#1e3a2f]"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#1e3a2f] text-white py-2 rounded-md text-xs font-bold hover:bg-opacity-90 transition-all disabled:opacity-60"
              >
                {loading ? "Sending..." : "Subscribe Now"}
              </button>
            </form>
          ) : (
            <div className="text-center py-4 text-green-700 text-sm font-bold">
              ✓ Welcome to the team!
            </div>
          )}
        </div>
      </div>

      <style jsx global>{`
        @keyframes strong-wiggle {
          0%, 90%, 100% { transform: rotate(0deg) scale(1); }
          92% { transform: rotate(15deg) scale(1.1); }
          94% { transform: rotate(-15deg) scale(1.1); }
          96% { transform: rotate(15deg) scale(1.1); }
          98% { transform: rotate(-15deg) scale(1.1); }
        }
        .subscribe-attention {
          animation: strong-wiggle 3s infinite;
        }
      `}</style>
    </>
  )
}
