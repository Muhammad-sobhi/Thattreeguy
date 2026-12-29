import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Leaf } from "lucide-react"
import { getImageUrl } from "@/lib/api"
import { formatDate, getPosts, SITE_URL } from "@/lib/blog"

const listUrl = (category, page = 1) => {
  const query = new URLSearchParams()
  if (category) query.set("category", category)
  if (page > 1) query.set("page", String(page))
  return `/blog${query.size ? `?${query}` : ""}`
}

const readParams = async (searchParams) => {
  const { category, page } = await searchParams
  return {
    category: typeof category === "string" ? category.slice(0, 60) : "",
    page: /^[1-9]\d{0,4}$/.test(page) ? Number(page) : 1,
  }
}

export async function generateMetadata({ searchParams }) {
  const { category, page } = await readParams(searchParams)
  const title = `${category || "Blog"} | That Tree Guy Tree Services`
  const description = "Tree care, garden design and seasonal landscaping advice from That Tree Guy."
  const url = SITE_URL + listUrl(category, page)

  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website" } }
}

function PostCard({ post, featured }) {
  return (
    <article
      className={`group relative overflow-hidden rounded-2xl bg-card shadow-md transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl ${
        featured ? "sm:col-span-2 lg:col-span-3 lg:grid lg:grid-cols-5" : "flex flex-col"
      }`}
    >
      <div className={`relative overflow-hidden bg-primary ${featured ? "aspect-[16/9] lg:col-span-3" : "aspect-[3/2]"}`}>
        {post.cover_image_path ? (
          <Image
            src={getImageUrl(post.cover_image_path)}
            alt={post.cover_image_alt || ""}
            fill
            unoptimized
            priority={featured}
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        ) : (
          <Leaf aria-hidden className="absolute inset-0 m-auto h-12 w-12 text-primary-foreground/30" />
        )}
      </div>
      <div className={`flex flex-col p-6 ${featured ? "justify-center lg:col-span-2 lg:p-10" : "flex-1"}`}>
        <p className="text-sm text-muted-foreground">
          {post.category && <span className="font-medium text-primary">{post.category} &middot; </span>}
          <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>
        </p>
        <h2 className={`mt-3 font-serif font-medium text-foreground break-words ${featured ? "text-3xl lg:text-4xl" : "text-2xl"}`}>
          {/* The link covers the whole card */}
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0">{post.title}</Link>
        </h2>
        {post.excerpt && <p className="mt-3 line-clamp-3 leading-relaxed text-muted-foreground">{post.excerpt}</p>}
      </div>
    </article>
  )
}

export default async function BlogPage({ searchParams }) {
  const { category, page } = await readParams(searchParams)
  const { posts, categories } = await getPosts({ page, category })
  if (page > posts.last_page) notFound()

  const filterClass = (isActive) =>
    `px-4 py-2 text-sm font-medium rounded-sm transition-colors duration-300 ${
      isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
    }`

  return (
    <div className="mx-auto max-w-7xl px-6 lg:px-8">
      <header className="mb-12 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-serif text-5xl font-medium tracking-tight md:text-6xl">Tree and garden advice</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Pruning, planting and seasonal care, from the crew that does it every day.
          </p>
        </div>
        {categories.length > 1 && (
          <nav aria-label="Article categories" className="flex flex-wrap gap-2">
            <Link href={listUrl()} aria-current={!category ? "page" : undefined} className={filterClass(!category)}>All</Link>
            {categories.map((name) => (
              <Link key={name} href={listUrl(name)} aria-current={category === name ? "page" : undefined} className={filterClass(category === name)}>
                {name}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {posts.data.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.data.map((post, index) => (
            <PostCard key={post.id} post={post} featured={index === 0 && page === 1 && !category} />
          ))}
        </div>
      ) : (
        <p className="rounded-sm border border-dashed py-24 text-center text-muted-foreground">
          {category ? "No articles in this category yet." : "Our first articles are on the way."}
        </p>
      )}

      {posts.last_page > 1 && (
        <nav aria-label="Pages" className="mt-16 flex items-center justify-center gap-6 text-sm font-medium">
          {page > 1 && <Link href={listUrl(category, page - 1)} rel="prev" className="text-primary hover:underline underline-offset-4">Newer articles</Link>}
          <span className="text-muted-foreground">Page {page} of {posts.last_page}</span>
          {page < posts.last_page && <Link href={listUrl(category, page + 1)} rel="next" className="text-primary hover:underline underline-offset-4">Older articles</Link>}
        </nav>
      )}
    </div>
  )
}
