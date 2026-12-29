// The website's own copy, taken from the design. Services, portfolio and the about text are normally
// edited in the dashboard; these versions only show while the API has none or cannot be reached.

/**
 * What belongs to a service besides its dashboard text, matched by words in its title:
 * its scene in the film, the clip and poster in the services list, the short line shown in the film,
 * and its own page once it has one.
 * Order matters: "Hedge Trimming" is a hedge service, not a trimming one.
 */
export const SERVICE_SCENES = [
  { key: "hedge", match: /hedge/i, clip: "hedge", poster: "hedge" },
  { key: "stump", match: /stump/i, clip: "stump", poster: "stump" },
  {
    key: "storm", match: /emergency|storm/i, clip: "storm", poster: "storm",
    line: "Don't panic. Get everyone clear, stay away from any wires and call us.",
  },
  { key: "health", match: /health|assessment/i, clip: null, poster: "health" },
  {
    key: "lot", match: /(lot|land) clearing/i, clip: "lot", poster: "lot",
    line: "We clear trees, brush and stumps so you can get started.",
  },
  { key: "prune", match: /prun|trim/i, clip: "prune", poster: "prune" },
  { key: "removal", match: /removal/i, clip: "tree", poster: "s1", page: "/services/tree-removal" },
]

export const DEFAULT_SERVICES = [
  {
    id: 1,
    title: "Tree Removal: The Big Goodbye",
    description:
      "Some trees have simply had enough. Dead, leaning, storm-damaged or growing somewhere they never should have, we take them down piece by piece, rope what needs roping and leave your house exactly where we found it. We can also help you find out if your city wants a permit first. Tree removal across Mississauga, Toronto, Oakville and the GTA.",
    tags: ["Large & hazardous trees", "Permit guidance", "Full cleanup"],
  },
  {
    id: 2,
    title: "Tree Pruning & Trimming: The High-Altitude Haircut",
    description:
      "Your trees should look like they belong in a botanical garden, not a haunted house. We remove dead limbs, open up the canopy and stop branches from holding hands with your roof or your power lines. Every cut is made where the tree can heal. No topping, ever. Just a sharp-looking tree and slightly jealous neighbours.",
    tags: ["Deadwood removal", "Crown thinning", "Roof clearance"],
  },
  {
    id: 3,
    title: "Hedge Trimming: The Great Wall of Green",
    description:
      "If your hedge has started eating the sidewalk, it is time for a trim. We turn overgrown cedars and wild privet into crisp, clean lines that would make a drill sergeant proud. We shape them so the bottom stays green, we don't cut into bare wood, and we take the clippings with us.",
    tags: ["Cedar hedges", "Tall hedges", "Clippings removed"],
  },
  {
    id: 4,
    title: "Stump Grinding: The Ankle-Saver",
    description:
      "Leftover stumps are nature's way of tripping you while you carry the groceries. We grind them below the surface so you get your lawn back and your shins stay safe. Keep the chips as free mulch, or let us take them away.",
    tags: ["Any size stump", "Ground below grade", "Lawn-ready finish"],
  },
  {
    id: 5,
    title: "Emergency Tree Service: When Mother Nature Throws a Tantrum",
    description:
      "When a storm parks a two-ton oak on your driveway (or your roof), don't panic. Get everyone clear, stay away from any wires and call us. We make the site safe, clear the mess and give you photos and a written description of the work for your insurance claim.",
    tags: ["Storm cleanup", "Fallen trees", "Hanging limbs"],
  },
  {
    id: 6,
    title: "Tree Health Check: The Tree Whisperer",
    description:
      "Is your tree looking a little leaf-depressed? Before it takes an unannounced nap on your garage, let an ISA certified arborist have a look. We will tell you honestly if it needs a trim, some support or a proper goodbye. If it is fine, we will say that too.",
    tags: ["ISA certified", "Tree risk checks", "Honest advice"],
  },
  {
    id: 7,
    title: "Lot Clearing: From Jungle to Job Site",
    description:
      "Builders, landscapers, property managers and brave homeowners: we clear trees, brush and stumps so you can get started. We help you sort out tree permits before the first cut, work around your schedule and leave the site ready for the next crew.",
    tags: ["Residential & commercial", "Brush & stump removal", "Permit guidance"],
  },
]

export const DEFAULT_PORTFOLIO = [
  "Tree pruning in Port Credit, before and after",
  "Tree pruning on Oakwood Ave, Toronto, before and after",
  "Tall hedge trimming",
  "Large tree removal, cut and stacked",
  "Climber taking a tree down in sections",
  "Stump grinding on a front lawn",
  "Storm-damaged tree on a front lawn",
  "Winter pruning in a backyard",
  "Branch chipping and cleanup",
  "Backyard tree removal",
  "Tree work beside a home",
  "Lot clearing",
].map((title, index) => ({
  id: index + 1,
  title,
  category: "Residential",
  image: `/images/portfolio/${String(index).padStart(2, "0")}.webp`,
}))

export const DEFAULT_ABOUT = {
  title: "\"I'm the guy you call when the branches get too high and the backyard gets too wild.\"",
  description: `I'm Muha, but most folks just call me "That Tree Guy". While my expert crew handles the high-altitude climbing, I'm the one on the ground making sure every cut is calculated, every worker is safe, and your property stays pristine.

I started That Tree Guy Tree Services because I saw a gap in the industry: homeowners were tired of "tree specialists" who disappeared when it came time to communicate or clean up. I run my business on three simple rules: Show up on time, do exactly what you promised, and leave the yard better than you found it.

When you hire us, you're getting more than just a guy with a chainsaw. You're getting a project lead who oversees the entire operation from start to finish. I handle the logistics, the safety rigging, and the final walkthrough to ensure that the only thing you're left with is a beautiful view and a job well done.`,
  extra: `Why us?
- Fully insured (we break it, we fix it)
- ISA certified (it means we know what we are doing)
- Quality oriented (in other words, better safe than sorry)`,
  values: {
    excellence: "We don't leave anything for coincidence 🤔",
    community: "We love to contribute and help whenever we can ♥",
    sustainability: "Making sure that all of our sources and work is Canadian 🍁 and self sufficient",
    trust: "We grow reputation not bank accounts 😊",
  },
}

export const BUSINESS_NAME = "That Tree Guy Tree Services"

export const CONTACT = {
  phone: "+1 647-712-2074",
  phoneLink: "tel:+16477122074",
  email: "Muha@Thattreeguyts.com",
  address: "66 Minnewawa Rd, Mississauga, ON L5G 1C7",
  hours: ["Summer, Mon-Sat: 8am - 9pm", "Winter, Mon-Sat: 8am - 5pm"],
}

export const REVIEWS_URL = "https://maps.app.goo.gl/VixtEda5pM4thDwdA"
export const PRIVACY_URL = "/privacy-policy"
