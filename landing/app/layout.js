import { Playfair_Display, Inter } from 'next/font/google'
import './globals.css'
import './site.css'
import { FloatingActions } from "@/src/components/floating-actions"
import { SITE_URL } from "@/lib/blog"
import Script from 'next/script'
const playfair = Playfair_Display({ 
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: '--font-serif'
});

const inter = Inter({ 
  subsets: ["latin"],
  variable: '--font-sans'
});

const title = 'That Tree Guy | Tree Services in Toronto and the GTA'
const description = 'That Tree Guy Tree Services: tree removal, pruning, hedge trimming, stump grinding, emergency tree service, tree health checks and lot clearing in Toronto and the GTA.'

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  openGraph: { title, description, type: 'website', images: ['/images/s1.webp'] },
}

export default function RootLayout({ children }) {
  return (
    <html lang="en-CA">
	<body className={`${inter.variable} ${playfair.variable} font-sans antialiased`}>
        {children}
        <FloatingActions />
	<Script
          src="https://www.googletagmanager.com/gtag/js?id=G-E67C852E51"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-E67C852E51');
          `}
        </Script>
      </body>
    </html>
  )
}
