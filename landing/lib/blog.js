import { getJson } from "./server-api"

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://thattreeguyts.com"

/** One page of published articles: { posts: { data, current_page, last_page }, categories } */
export const getPosts = ({ page = 1, category, perPage } = {}) => {
  const query = new URLSearchParams({ page: String(page) })
  if (category) query.set("category", category)
  if (perPage) query.set("per_page", String(perPage))
  return getJson(`/public/blog?${query}`)
}

/** A published article with its content, or null when there is none at this link. */
export const getPost = (slug) => getJson(`/public/blog/${encodeURIComponent(slug)}`)

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-CA", { dateStyle: "long", timeZone: "America/Toronto" })
