import { notFound } from "next/navigation"
import { ArticleContent } from "@/src/components/article-content"
import { getPost, SITE_URL } from "@/lib/blog"

// Built on request, so the website can be built while the API is offline.
export const dynamic = "force-dynamic"

export const metadata = {
  title: "Privacy Policy | That Tree Guy Tree Services",
  description: "How That Tree Guy Tree Services collects, uses and protects your personal information.",
  alternates: { canonical: `${SITE_URL}/privacy-policy` },
}

/** Still written in the dashboard's blog editor, under the link "privacy-policy". */
export default async function PrivacyPolicyPage() {
  const policy = await getPost("privacy-policy")
  if (!policy) notFound()

  return (
    <article className="mx-auto max-w-3xl px-6 lg:px-8">
      <h1 className="mb-12 font-serif text-4xl font-medium leading-tight tracking-tight md:text-5xl lg:text-6xl">{policy.title}</h1>
      <ArticleContent content={policy.content} />
    </article>
  )
}
