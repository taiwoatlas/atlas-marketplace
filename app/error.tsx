'use client'
import Link from 'next/link'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md p-4">
      <div className="card">
        <h1 className="font-head text-2xl font-bold text-dark">Something went wrong</h1>
        <p className="mt-2">{error.message}</p>
        {error.digest && <p className="mt-1 text-sm">Reference: {error.digest}</p>}
        <button onClick={reset} className="btn">Try again</button>
        <Link href="/account" className="btn ml-2">Back to account</Link>
      </div>
    </main>
  )
}
