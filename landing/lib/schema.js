// Structured data: tells search engines who the business is and who wrote each article.
// To add once the owner confirms them: opening hours, the logo and the ISA certificate holder's name.
import { getImageUrl } from "./api"
import { SITE_URL } from "./blog"
import { BUSINESS_NAME } from "./site-content"

const BUSINESS_ID = "https://thattreeguyts.com/#business"

/** The home page only. */
export const BUSINESS_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "HomeAndConstructionBusiness",
      "@id": "https://thattreeguyts.com/#business",
      name: "That Tree Guy Tree Services",
      alternateName: "That Tree Guy",
      url: "https://thattreeguyts.com/",
      telephone: "+1-647-712-2074",
      email: "muha@thattreeguyts.com",
      description: "Tree removal, pruning, hedge trimming, stump grinding, emergency tree service, tree health checks and lot clearing in Mississauga, Toronto and the GTA.",
      image: "https://api.thattreeguyts.com/storage/portfolio/3jwTMC69KCEqOaJcoaIiL4HTCs6AGCDFufBIuBhg.jpg",
      foundingDate: "2023",
      founder: { "@type": "Person", "@id": "https://thattreeguyts.com/#muha", name: "Muha", jobTitle: "Owner" },
      address: { "@type": "PostalAddress", addressLocality: "Mississauga", addressRegion: "ON", addressCountry: "CA" },
      areaServed: [
        { "@type": "City", name: "Mississauga" },
        { "@type": "City", name: "Toronto" },
        { "@type": "City", name: "Oakville" },
        { "@type": "City", name: "Burlington" },
        { "@type": "City", name: "Hamilton" },
        { "@type": "City", name: "Brampton" },
      ],
      hasMap: "https://maps.app.goo.gl/VixtEda5pM4thDwdA",
      sameAs: [
        "https://www.facebook.com/profile.php?id=61554912482124",
        "https://www.instagram.com/isatreeguy",
        "https://www.homestars.com/profile/that-tree-guy",
      ],
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Tree services",
        itemListElement: [
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Tree Removal",
              description: "Removal of large, dead, leaning and storm-damaged trees, with permit guidance and full cleanup.",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Tree Pruning and Trimming",
              description: "Deadwood removal, crown thinning and roof clearance.",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Hedge Trimming",
              description: "Trimming and shaping of cedar, privet and tall hedges, with clippings removed.",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Stump Grinding",
              description: "Stumps of any size ground below grade.",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Emergency Tree Service",
              description: "Storm cleanup, fallen trees and hanging limbs.",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Tree Health Check",
              description: "Tree risk checks and honest advice from an ISA certified arborist.",
            },
          },
          {
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: "Lot Clearing",
              description: "Tree, brush and stump removal for residential and commercial sites.",
            },
          },
        ],
      },
    },
    {
      "@type": "WebSite",
      "@id": "https://thattreeguyts.com/#website",
      url: "https://thattreeguyts.com/",
      name: "That Tree Guy Tree Services",
      inLanguage: "en-CA",
      publisher: { "@id": "https://thattreeguyts.com/#business" },
    },
  ],
}

/** The tree removal page only. The questions are the ones shown on the page. */
export const treeRemovalSchema = (questions) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Service",
      "@id": "https://thattreeguyts.com/services/tree-removal#service",
      name: "Tree Removal",
      serviceType: "Tree removal",
      url: "https://thattreeguyts.com/services/tree-removal",
      description: "Tree removal in Mississauga, Toronto, Oakville, Brampton and the GTA, with permit guidance and full cleanup.",
      provider: {
        "@type": "HomeAndConstructionBusiness",
        "@id": "https://thattreeguyts.com/#business",
        name: "That Tree Guy Tree Services",
        telephone: "+1-647-712-2074",
        url: "https://thattreeguyts.com/",
      },
      areaServed: [
        { "@type": "City", name: "Mississauga" },
        { "@type": "City", name: "Toronto" },
        { "@type": "City", name: "Oakville" },
        { "@type": "City", name: "Brampton" },
      ],
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://thattreeguyts.com/" },
        { "@type": "ListItem", position: 2, name: "Tree Removal", item: "https://thattreeguyts.com/services/tree-removal" },
      ],
    },
    {
      "@type": "FAQPage",
      "@id": "https://thattreeguyts.com/services/tree-removal#faq",
      mainEntity: questions.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  ],
})

/** Scheduled articles are last saved before they appear, so an article is never older than its publish date. */
export const lastChanged = ({ published_at, updated_at }) =>
  new Date(updated_at) > new Date(published_at) ? updated_at : published_at

export const articleSchema = (post) => {
  const url = `${SITE_URL}/blog/${post.slug}`
  const trail = [["Home", `${SITE_URL}/`], ["Blog", `${SITE_URL}/blog`], [post.title, url]]

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        mainEntityOfPage: url,
        headline: post.title,
        description: post.meta_description || post.excerpt || undefined,
        image: getImageUrl(post.cover_image_path) || undefined,
        datePublished: post.published_at,
        dateModified: lastChanged(post),
        author: { "@type": "Person", name: "Muha", jobTitle: `Owner, ${BUSINESS_NAME}`, url: `${SITE_URL}/#about` },
        publisher: { "@type": "HomeAndConstructionBusiness", "@id": BUSINESS_ID, name: BUSINESS_NAME, url: `${SITE_URL}/` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: trail.map(([name, item], index) => ({ "@type": "ListItem", position: index + 1, name, item })),
      },
    ],
  }
}
