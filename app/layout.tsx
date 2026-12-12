import type { Metadata } from 'next'
import Link from 'next/link'
import { Outfit, Open_Sans, Montserrat } from 'next/font/google'
import './globals.css'

const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit' })
const open = Open_Sans({ subsets: ['latin'], variable: '--font-open' })
const mont = Montserrat({ subsets: ['latin'], variable: '--font-montserrat' })

export const metadata: Metadata = { title: 'ATLAS: Machinery Within Reach', icons: { icon: '/favicon-32.png' } }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${open.variable} ${mont.variable}`}>
      <body className="bg-paper font-body text-[#1c211e]">
        <header className="flex min-h-[72px] items-center justify-between bg-white px-5">
          <Link href="/" className="flex items-center gap-2 font-head text-2xl font-bold text-primary">
            <img src="/atlas-mark.png" alt="" className="h-9" />ATLAS
          </Link>
        </header>
        {children}
      </body>
    </html>
  )
}
