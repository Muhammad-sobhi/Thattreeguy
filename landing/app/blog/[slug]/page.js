import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { ArticleContent } from "@/src/components/article-content"
import { CallLink } from "@/src/components/call-link"
import { JsonLd } from "@/src/components/json-ld"
import { getImageUrl } from "@/lib/api"
import { formatDate, getPost, SITE_URL } from "@/lib/blog"
import { articleSchema, lastChanged } from "@/lib/schema"
import { getServicePage } from "@/lib/site"
import { BUSINESS_NAME } from "@/lib/site-content"

export async function generateMetadata({ params }) {
  const { slug } = await params
  const post = await getPost(slug)
  if (!post) return { title: `Article not found | ${BUSINESS_NAME}` }

  const title = post.meta_title || post.title
  const description = post.meta_description || post.excerpt || undefined
  const url = `${SITE_URL}/blog/${post.slug}`
  const images = post.cover_image_path
    ? [{ url: getImageUrl(post.cover_image_path), alt: post.cover_image_alt || post.title }]
    : undefined

  return {
    title: `${title} | ${BUSINESS_NAME}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title, description, url, images,
      type: "article",
      publishedTime: post.published_at,
      modifiedTime: post.updated_at,
    },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images },
  }
}

export default async function ArticlePage({ params }) {
  const { slug } = await params
  const post = await getPost(slug)
  if (!post) notFound()

  const published = formatDate(post.published_at)
  const updated = formatDate(lastChanged(post))
  const servicePage = getServicePage(post.category)

  return (
    <article className="px-6 lg:px-8">
      <JsonLd data={articleSchema(post)} />
      <header className="mx-auto max-w-3xl">
        <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4">
          <ArrowLeft className="h-4 w-4" /> All articles
        </Link>
        <h1 className="mt-8 font-serif text-4xl font-medium leading-tight tracking-tight break-words md:text-5xl lg:text-6xl">{post.title}</h1>
        <p className="mt-6 text-muted-foreground">
          {post.category && (
            <>
              <Link href={`/blog?category=${encodeURIComponent(post.category)}`} className="font-medium text-primary hover:underline underline-offset-4">{post.category}</Link>
              {" "}&middot;{" "}
            </>
          )}
          <time dateTime={post.published_at}>{published}</time>
          {updated !== published && <> &middot; Updated <time dateTime={post.updated_at}>{updated}</time></>}
        </p>
        <p className="mt-1 text-muted-foreground">By Muha, owner of {BUSINESS_NAME}</p>
      </header>

      {post.cover_image_path && (
        <div className="relative mx-auto mt-12 aspect-[16/9] max-w-5xl overflow-hidden rounded-2xl bg-muted">
          <Image src={getImageUrl(post.cover_image_path)} alt={post.cover_image_alt || ""} fill unoptimized priority className="object-cover" />
        </div>
      )}

      <div className="mx-auto mt-12 max-w-3xl">
        <ArticleContent content={post.content} />

        <aside className="mt-16 rounded-2xl bg-primary p-8 text-primary-foreground sm:p-12">
          <h2 className="font-serif text-3xl font-medium">Need a hand with your trees?</h2>
          <p className="mt-3 text-primary-foreground/80">Tell us about your yard and we&apos;ll send you a free quote.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/#contact"
              className="inline-block rounded-full bg-background px-6 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-background/90"
            >
              Get Free Quote
            </Link>
            <CallLink className="inline-flex items-center gap-2 py-2.5 font-medium underline-offset-4 hover:underline [&_svg]:size-4" />
          </div>
          {servicePage && (
            <Link href={servicePage} aria-label={`Learn more about ${post.category}`} className="mt-4 inline-block underline underline-offset-4">Learn more</Link>
          )}
        </aside>
      </div>
    </article>
  )
}
