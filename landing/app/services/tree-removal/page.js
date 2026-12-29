import Image from "next/image"
import { ApiImage } from "@/src/components/api-image"
import { CallLink } from "@/src/components/call-link"
import { Footer } from "@/src/components/footer"
import { Header } from "@/src/components/header"
import { JsonLd } from "@/src/components/json-ld"
import { ScrollProgress } from "@/src/components/scroll-progress"
import { SiteLink } from "@/src/components/site-link"
import { SITE_URL } from "@/lib/blog"
import { treeRemovalSchema } from "@/lib/schema"
import { getPortfolio, getServices, getSettings } from "@/lib/site"

export const revalidate = 60

const title = "Tree Removal in Mississauga, Toronto and the GTA | That Tree Guy Tree Services"
const description = "Tree removal in Mississauga, Toronto, Oakville, Brampton and the GTA. Permit guidance, full cleanup, ISA certified and fully insured. Get a free quote."
const url = `${SITE_URL}/services/tree-removal`

export const metadata = { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website" } }

// Every fact and answer here is taken from the services list, the About section and our own articles.

const INCLUDED = [
  ["Large & hazardous trees", "Dead, leaning, storm-damaged or growing somewhere they never should have."],
  ["Piece by piece", "We take them down piece by piece, rope what needs roping and leave your house exactly where we found it."],
  ["Permit guidance", "We can also help you find out if your city wants a permit first."],
  ["Full cleanup", "We clean up after ourselves."],
]

const PRICE_FACTORS = [
  ["Size", "Height and trunk width matter most. Bigger trees mean more climbing, more cutting, more hours and a lot more wood to haul away."],
  ["What's underneath it", "A tree in an open yard can often come down in large pieces. A tree over your house, fence, pool or hydro lines has to be lowered bit by bit with ropes."],
  ["Access", "If everything has to go through a narrow side gate by hand, expect the job to take longer."],
  ["Condition", "Dead trees sound like they should be cheaper. Often they cost more. Brittle wood is unpredictable, so the crew has to work more carefully."],
  ["The stump", "Stump grinding is usually a separate line on the quote."],
  ["Permits", "Your city may charge its own fee on top of the work."],
]

const PERMITS = [
  ["Toronto", "30 cm or more across. Trees that are 100% dead don't need a permit."],
  ["Mississauga", "15 cm or more across, including dead and dying trees."],
  ["Oakville", "15 cm or more across, hedges included."],
  ["Brampton", "30 cm or more across and more than 2 metres from an occupied building."],
]

const QUESTIONS = [
  {
    question: "Why don't you give a price over the phone?",
    answer: "Because we'd be guessing, and one of us would end up unhappy. To give you a fair quote we need two things: a photo of the tree with a rough idea of its size, and a clear picture of what you want done. Once we have those, you get a free quote with no pressure.",
  },
  {
    question: "Is the stump included?",
    answer: "Stump grinding is usually a separate line on the quote. We grind stumps below the surface. Keep the chips as free mulch, or let us take them away.",
  },
  {
    question: "Do I need a permit if the tree is dead?",
    answer: "Trees that are 100% dead don't need a permit in Toronto. In Mississauga and Oakville, dead trees 15 cm or more across still need one, but there is no fee.",
  },
  {
    question: "What if the tree sits on the property line?",
    answer: "Then you share it. In Toronto, any owner can apply, but the others have to agree. Talk to your neighbour first, ideally before anyone hears a chainsaw.",
  },
  {
    question: "Can you save money on tree removal?",
    answer: "Yes. Book in winter: from November to February most tree crews are less busy, so it's easier to get the date you want. Do several trees at once: we offer bulk pricing for larger jobs. Ask about our 15% seniors discount.",
  },
  {
    question: "A tree just came down in a storm. What do you do first?",
    answer: "Look for power lines before you go near it. Stay at least 10 metres back and call 911 and your hydro company. Get people out of the way, take photos before anything moves and call your insurer. Don't cut it yourself.",
  },
]

const Facts = ({ items, className = "" }) => (
  <div className={`facts ${className}`}>
    {items.map(([name, text]) => <div key={name}><h3>{name}</h3><p>{text}</p></div>)}
  </div>
)

export default async function TreeRemovalPage() {
  const [services, projects, settings] = await Promise.all([getServices(), getPortfolio(), getSettings()])
  const jobs = projects.filter((project) => /removal|storm/i.test(project.title)).slice(0, 3)

  return (
    <>
      <JsonLd data={treeRemovalSchema(QUESTIONS)} />
      <ScrollProgress />
      <Header services={services} />
      <main className="site">
        <section className="band gt">
          <div className="in">
            <p className="eb">Our services</p>
            <h1>Tree Removal <small>in Mississauga, Toronto and the GTA</small></h1>
            <p>Some trees have simply had enough. We take them down piece by piece, rope what needs roping and leave your house exactly where we found it.</p>
            <div className="two">
              <SiteLink className="rust" href="#contact">Get Free Quote</SiteLink>
              <CallLink className="glass" />
            </div>
          </div>
        </section>

        <section className="band">
          <div className="in">
            <h2>What is included</h2>
            <div className="svc">
              <Facts items={INCLUDED} />
              <figure>
                <Image src="/images/portfolio/04.webp" alt="Climber taking a tree down in sections" fill sizes="(max-width: 820px) 100vw, 50vw" style={{ objectPosition: "18% center" }} />
              </figure>
            </div>
          </div>
        </section>

        <section className="band ts">
          <div className="in">
            <h2>What changes the price</h2>
            <p className="lead">
              Most homeowners in Toronto pay somewhere between $800 and $2,700 or more to remove a tree, according to{" "}
              <a href="https://www.homestars.com/gardening-outdoors/price-guides/tree-removal-cost-toronto" target="_blank" rel="noopener noreferrer">HomeStars</a>.
            </p>
            <Facts items={PRICE_FACTORS} className="three" />
          </div>
        </section>

        <section className="band">
          <div className="in">
            <h2>How long it takes</h2>
            <p className="lead">
              Bigger trees mean more hours. A tree over your house, fence, pool or hydro lines has to be lowered bit by bit with ropes, and that&apos;s slower.
              If you need a permit, allow up to 30 business days for the City in Mississauga and Brampton.
            </p>
            <h2 className="next">Permits</h2>
            <p className="lead">In most of the GTA you need a permit if the tree is big enough.</p>
            <Facts items={PERMITS} />
            <p className="lead">Fees and rules change, so check your city&apos;s page before you apply.</p>
          </div>
        </section>

        <section className="band ts">
          <div className="in pair">
            <div>
              <h2>Insurance</h2>
              <p className="lead">We are fully insured and ISA certified. After a storm, we give you photos and a written description of the work for your insurance claim.</p>
            </div>
            <div>
              <h2>Cleanup</h2>
              <p className="lead">We clean up after ourselves and leave the yard better than we found it.</p>
            </div>
          </div>
        </section>

        {jobs.length > 0 && (
          <section className="band wk">
            <div className="in">
              <h2>Our Recent Work</h2>
              <p>Photos from our own jobs.</p>
              <div className="row">
                {jobs.map(({ id, title: name, category, image }) => (
                  <figure className="c" key={id}>
                    <ApiImage src={image} alt={name} width={800} height={400} sizes="(max-width: 820px) 100vw, 33vw" />
                    <figcaption><small>{category}</small>{name}</figcaption>
                  </figure>
                ))}
              </div>
              <SiteLink className="rust" href="/portfolio">View Our Work</SiteLink>
            </div>
          </section>
        )}

        <section className="band ts">
          <div className="in">
            <h2>Questions customers ask</h2>
            <div className="svc">
              <div>
                {QUESTIONS.map(({ question, answer }, index) => (
                  <details key={question} name="question" open={index === 0}>
                    <summary>{question}</summary>
                    <p>{answer}</p>
                  </details>
                ))}
              </div>
              <figure>
                <Image src="/images/portfolio/08.webp" alt="Branch chipping and cleanup" fill sizes="(max-width: 820px) 100vw, 50vw" />
              </figure>
            </div>
          </div>
        </section>
      </main>
      <Footer settings={settings} />
    </>
  )
}
