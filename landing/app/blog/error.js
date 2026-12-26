"use client"

export default function BlogError() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-24 text-center">
      <h1 className="font-serif text-4xl font-medium">We couldn&apos;t load this page</h1>
      <p className="mt-4 text-muted-foreground">Something went wrong on our side. Please try again in a moment.</p>
      <button
        // A full reload, because the article is fetched on the server.
        onClick={() => window.location.reload()}
        className="mt-8 rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
      >
        Try again
      </button>
    </div>
  )
}
