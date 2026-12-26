// Server-side reads for the blog. Unlike fetchData in api.js, a failed request throws instead of
// looking like a missing article, and responses are reused for a minute.
const API_URL = `${process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.thattreeguyts.com"}/api`

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://thattreeguyts.com"

const get = async (endpoint) => {
  const res = await fetch(`${API_URL}${endpoint}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Blog request failed: ${res.status}`)
  return res.json()
}

/** One page of published articles: { posts: { data, current_page, last_page }, categories } */
export const getPosts = ({ page = 1, category, perPage } = {}) => {
  const query = new URLSearchParams({ page: String(page) })
  if (category) query.set("category", category)
  if (perPage) query.set("per_page", String(perPage))
  return get(`/public/blog?${query}`)
}

/** A published article with its content, or null when there is none at this link. */
export const getPost = (slug) => get(`/public/blog/${encodeURIComponent(slug)}`)

/** Site settings for the footer; the blog still works without them. */
export const getSettings = () => get("/settings").catch(() => ({}))

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-CA", { dateStyle: "long", timeZone: "America/Toronto" })
