"use client"

import { useSearchParams } from "next/navigation"
import { useForm } from "./use-form"

const STARS = [1, 2, 3, 4, 5]

/** The review a customer writes from the link in their email; it is shown after approval in the dashboard. */
export function StoryForm() {
  const token = useSearchParams().get("token")
  const { status, reason, onSubmit } = useForm("/submit-story", ({ content, rating }) => ({ token, content, rating: Number(rating) }))

  if (!token) return <p className="error" role="alert">This link is not valid. Please open the link in our email again.</p>

  if (status === "sent") {
    return (
      <div className="thanks" role="status">
        <h2>Thank you!</h2>
        <p>Your story has been sent to us.</p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="rate" role="radiogroup" aria-label="Rating">
        {STARS.map((star) => (
          <label key={star}>
            <input type="radio" name="rating" value={star} defaultChecked={star === 5} aria-label={`${star} out of 5`} />
            <span aria-hidden="true">★</span>
          </label>
        ))}
      </div>
      <label>Your experience *<textarea name="content" minLength={10} required /></label>
      <button disabled={status === "sending"}>{status === "sending" ? "Sending..." : "Send My Story"}</button>
      {status === "failed" && <p className="error" role="alert">Your story was not sent. {reason}</p>}
    </form>
  )
}
