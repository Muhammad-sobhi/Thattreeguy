import { getPosts, SITE_URL } from "@/lib/blog"

// Built on request, so the website can be built while the API is offline.
export const dynamic = "force-dynamic"

export default async function sitemap() {
  const articles = []
  let lastPage = 1
  for (let page = 1; page <= lastPage; page++) {
    const { posts } = await getPosts({ page, perPage: 100 })
    lastPage = posts.last_page
    articles.push(...posts.data)
  }

  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/services/tree-removal` },
    { url: `${SITE_URL}/portfolio` },
    { url: `${SITE_URL}/blog` },
    { url: `${SITE_URL}/privacy-policy` },
    ...articles.map((post) => ({ url: `${SITE_URL}/blog/${post.slug}`, lastModified: post.updated_at })),
  ]
}
