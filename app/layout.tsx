import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Fredoka, Nunito } from 'next/font/google'
import { FruitAssistant } from '@/components/assistant/fruit-assistant'
import { SiteHeader } from '@/components/site-header'
import './globals.css'

const fredoka = Fredoka({ subsets: ['latin'], variable: '--font-fredoka', weight: ['400', '500', '600'] })
const nunito = Nunito({ subsets: ['latin'], variable: '--font-nunito' })

export const metadata: Metadata = {
  title: 'Food Rescue AI · Predict surplus, rescue every meal',
  description:
    'Food Rescue AI predicts restaurant food surplus, matches it with charities and coordinates pickups, with Mandy the AI assistant to answer questions from real records.',
  generator: 'v0.app',
  icons: { icon: '/food/mascot.png', apple: '/food/mascot.png' },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#eef6ec',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable} bg-background`}>
      <body className="min-h-dvh font-sans antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-card focus:px-4 focus:py-2">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="mx-auto flex max-w-6xl flex-col gap-8 px-4 pb-40 pt-8">
          {children}
        </main>
        <FruitAssistant />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
