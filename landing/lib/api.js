export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.thattreeguyts.com"

export const getImageUrl = (path) => {
  if (!path) return ""
  if (path.startsWith("http")) return path
  return `${API_BASE_URL}/storage/${path}`
}

/** Sends one of the website forms from the visitor's browser. Throws the API's reason when it was not saved. */
export const submitForm = async (endpoint, form) => {
  const response = await fetch(`${API_BASE_URL}/api${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(form),
  })
  if (response.ok) return
  const { message } = await response.json().catch(() => ({}))
  // Below 500 the API explains what to correct; its own failures mean nothing to a visitor.
  throw new Error((response.status < 500 && message) || "Please try again in a moment.")
}
