"use client"

import { useState } from "react"
import { submitForm } from "@/lib/api"

/**
 * Sends a website form to the API. status: idle, sending, sent or failed (then `reason` says why).
 * `toBody` turns the filled-in fields into what the API expects.
 */
export function useForm(endpoint, toBody = (fields) => fields) {
  const [status, setStatus] = useState("idle")
  const [reason, setReason] = useState("")

  const onSubmit = async (event) => {
    event.preventDefault()
    if (status === "sending") return
    const form = event.currentTarget
    setStatus("sending")
    try {
      await submitForm(endpoint, toBody(Object.fromEntries(new FormData(form))))
      form.reset()
      setStatus("sent")
    } catch (error) {
      console.error(error)
      setReason(error.message)
      setStatus("failed")
    }
  }

  return { status, reason, setStatus, onSubmit }
}

/** A field people never see. Bots fill it in, and the API then ignores what they send. */
export function BotTrap() {
  return (
    <div className="trap" aria-hidden="true">
      <label>Leave this empty<input name="leave_empty" tabIndex={-1} autoComplete="off" /></label>
    </div>
  )
}
