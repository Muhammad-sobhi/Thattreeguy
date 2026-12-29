import { Suspense } from "react"
import { Footer } from "@/src/components/footer"
import { Header } from "@/src/components/header"
import { StoryForm } from "@/src/components/story-form"
import { getServices, getSettings } from "@/lib/site"

export const revalidate = 60

export const metadata = { title: "Share Your Story | That Tree Guy Tree Services", robots: { index: false } }

export default async function ShareStoryPage() {
  const [services, settings] = await Promise.all([getServices(), getSettings()])

  return (
    <>
      <Header services={services} />
      <main className="site band story">
        <div className="in">
          <h1>Share Your Story</h1>
          <p className="lead">How was your experience with That Tree Guy?</p>
          <Suspense>
            <StoryForm />
          </Suspense>
        </div>
      </main>
      <Footer settings={settings} />
    </>
  )
}
