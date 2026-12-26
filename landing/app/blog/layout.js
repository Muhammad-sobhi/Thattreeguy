import { Header } from "@/src/components/header"
import { Footer } from "@/src/components/footer"
import { getSettings } from "@/lib/blog"

export default async function BlogLayout({ children }) {
  const settings = await getSettings()

  return (
    <>
      <Header />
      <main className="min-h-screen pt-32 pb-24 lg:pt-40">{children}</main>
      <Footer settings={settings} />
    </>
  )
}
