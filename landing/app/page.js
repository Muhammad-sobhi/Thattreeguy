import { About } from "@/src/components/about"
import { Contact } from "@/src/components/contact"
import { DragCompare } from "@/src/components/drag-compare"
import { Film } from "@/src/components/film"
import { Footer } from "@/src/components/footer"
import { Header } from "@/src/components/header"
import { Partners } from "@/src/components/Partners"
import { RecentWork } from "@/src/components/recent-work"
import { ScrollProgress } from "@/src/components/scroll-progress"
import { Services } from "@/src/components/services"
import { Strip } from "@/src/components/strip"
import { Testimonials } from "@/src/components/testimonials"
import { SITE_URL } from "@/lib/blog"
import { byScene, getPortfolio, getServices, getSettings, getTestimonials, readAbout, readPartners } from "@/lib/site"

// Dashboard changes show up within a minute.
export const revalidate = 60

export const metadata = { alternates: { canonical: SITE_URL } }

export default async function Home() {
  const [services, projects, settings, stories] = await Promise.all([
    getServices(), getPortfolio(), getSettings(), getTestimonials(),
  ])

  return (
    <>
      <ScrollProgress />
      <Header services={services} />
      <main className="site" id="top">
        <Film services={byScene(services)} />
        <Strip />
        <Services services={services} />
        <DragCompare />
        <About about={readAbout(settings)} />
        <RecentWork projects={projects} />
        <Partners partners={readPartners(settings)} />
        <Testimonials stories={stories} />
        <Contact />
      </main>
      <Footer settings={settings} />
    </>
  )
}
