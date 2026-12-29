// Server-side reads for the website: dashboard content, tidied up for the pages. The website stays
// up with the design's own copy (site-content.js) when the API cannot be reached.
import { getImageUrl } from "./api"
import { getJson } from "./server-api"
import { DEFAULT_ABOUT, DEFAULT_PORTFOLIO, DEFAULT_SERVICES, SERVICE_SCENES } from "./site-content"

const readList = async (endpoint) => {
  try {
    const items = await getJson(endpoint)
    return Array.isArray(items) ? items : []
  } catch (error) {
    console.error(`Could not load ${endpoint}:`, error.message)
    return []
  }
}

const parseList = (value) => {
  if (Array.isArray(value)) return value
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** The page of the service an article category or title is about, or null. */
export const getServicePage = (text) => SERVICE_SCENES.find(({ match }) => match.test(text || ""))?.page ?? null

const firstSentence = (text) => text.match(/^.*?[.!?](?=\s|$)/s)?.[0] ?? text

const toService = ({ id, title, description, tags, image_path }) => {
  const scene = SERVICE_SCENES.find(({ match }) => match.test(title))
  const isDesignText = DEFAULT_SERVICES.some((service) => service.description === description)
  // "Tree Removal: The Big Goodbye" is set as a name and a nickname in italics.
  const [name, ...nickname] = title.split(": ")

  return {
    id,
    title,
    name: nickname.length ? `${name}:` : name,
    nickname: nickname.join(": "),
    description: description || "",
    line: (isDesignText && scene?.line) || firstSentence(description || ""),
    tags: parseList(tags),
    scene: scene?.key ?? null,
    page: scene?.page ?? null,
    clip: scene?.clip ? `/video/${scene.clip}.mp4` : null,
    image: scene ? `/images/${scene.poster}.webp` : getImageUrl(image_path),
  }
}

export const getServices = async () => {
  const services = (await readList("/services")).filter(({ title }) => title)
  services.sort((a, b) => a.order - b.order || a.id - b.id)
  return (services.length ? services : DEFAULT_SERVICES).map(toService)
}

export const getPortfolio = async () => {
  const items = (await readList("/portfolio")).filter(({ image_path }) => image_path)
  if (!items.length) return DEFAULT_PORTFOLIO
  return items.map(({ id, title, category, image_path, is_featured }) => ({
    id, title, category, image: getImageUrl(image_path), isFeatured: Boolean(is_featured),
  }))
}

export const getTestimonials = async () =>
  (await readList("/public/testimonials")).map(({ id, content, rating, lead }) => ({
    id, content, rating: Number(rating) || 0, name: lead?.full_name || "Valued customer",
  }))

export const getSettings = async () => {
  try {
    // An empty settings table arrives as [] instead of {}.
    return { ...(await getJson("/settings")) }
  } catch (error) {
    console.error("Could not load /settings:", error.message)
    return {}
  }
}

export const readAbout = (settings) => {
  const [heading = "", ...lines] = (settings.about_extra_text || DEFAULT_ABOUT.extra)
    .split("\n").map((line) => line.trim()).filter(Boolean)

  return {
    title: settings.about_title || DEFAULT_ABOUT.title,
    paragraphs: (settings.about_description || DEFAULT_ABOUT.description).split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean),
    image: getImageUrl(settings.about_image_path) || "/images/muha.webp",
    values: Object.entries(DEFAULT_ABOUT.values).map(([key, text]) => ({
      title: key[0].toUpperCase() + key.slice(1),
      text: settings[`value_${key}`] || text,
    })),
    extra: { heading, points: lines.map((line) => line.replace(/^[-•*]\s*/, "")) },
  }
}

export const readPartners = (settings) =>
  parseList(settings.partner_logos).filter(({ path }) => path).map(({ id, path, name, url }) => {
    const link = /^https?:\/\//i.test(url) && URL.canParse(url) ? url : null
    return {
      id: id || path,
      // The dashboard names every logo "Partner Logo"; the site it links to says more.
      name: link ? new URL(link).hostname.replace(/^www\./, "") : name || "Partner",
      image: getImageUrl(path.replace(/\\/g, "/")),
      url: link,
    }
  })

/** The service shown in each scene of the film, by scene key; scenes without one keep the design's text. */
export const byScene = (services) => {
  const inFilm = [...DEFAULT_SERVICES.map(toService), ...services].filter(({ scene }) => scene)
  return Object.fromEntries(inFilm.map((service) => [service.scene, service]))
}
