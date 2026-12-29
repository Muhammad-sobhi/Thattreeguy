import { API_BASE_URL } from "./api"

/**
 * Reads the API from the website's server and reuses the answer for a minute.
 * A missing record is null; any other failure throws, so it never looks like missing content.
 */
export const getJson = async (endpoint) => {
  const res = await fetch(`${API_BASE_URL}/api${endpoint}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`API request failed: ${res.status}`)
  return res.json()
}
