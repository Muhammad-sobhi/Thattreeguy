import { CallLink } from "@/src/components/call-link"
import { Footer } from "@/src/components/footer"
import { Header } from "@/src/components/header"
import { PortfolioGallery } from "@/src/components/portfolio-gallery"
import { ScrollProgress } from "@/src/components/scroll-progress"
import { SiteLink } from "@/src/components/site-link"
import { SITE_URL } from "@/lib/blog"
import { getPortfolio, getServices, getSettings } from "@/lib/site"

export const revalidate = 60

const title = "Our Recent Work | That Tree Guy Tree Services"
const description = "Photos of tree removal, pruning, hedge trimming, stump grinding and lot clearing jobs by That Tree Guy in Toronto and the GTA."
const url = `${SITE_URL}/portfolio`

export const metadata = { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website" } }

export default async function PortfolioPage() {
  const [services, projects, settings] = await Promise.all([getServices(), getPortfolio(), getSettings()])

  return (
    <>
      <ScrollProgress />
      <Header services={services} />
      <main className="site">
        <section className="band gt">
          <div className="in">
            <p className="eb">Portfolio</p>
            <h1>Our Recent Work</h1>
            <p>Every photo on this page is from our own jobs.</p>
          </div>
        </section>
        <section className="band">
          <div className="in">
            <PortfolioGallery projects={projects} />
            <div className="two">
              <SiteLink className="rust" href="#contact">Start Your Project</SiteLink>
              <CallLink />
            </div>
          </div>
        </section>
      </main>
      <Footer settings={settings} />
    </>
  )
}
