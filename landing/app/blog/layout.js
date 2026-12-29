import { Header } from "@/src/components/header"
import { Footer } from "@/src/components/footer"
import { getServices, getSettings } from "@/lib/site"

export default async function BlogLayout({ children }) {
  const [services, settings] = await Promise.all([getServices(), getSettings()])

  return (
    <>
      <Header services={services} />
      <main className="min-h-screen pt-32 pb-24 lg:pt-40">{children}</main>
      <Footer settings={settings} />
    </>
  )
}
