import Link from 'next/link'
import { login } from '@/app/actions'

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  const { error, notice } = await searchParams
  return (
    <main className="mx-auto max-w-md p-4">
      <form action={login} className="card">
        <h1 className="font-head text-2xl font-bold text-dark">Sign in</h1>
        {notice && <p role="status" className="mt-3 font-semibold text-primary">{notice}</p>}
        {error && <p role="alert" className="mt-3 font-semibold text-red-700">{error}</p>}
        <label className="lbl">Email<input name="email" type="email" required autoComplete="email" className="field" /></label>
        <label className="lbl">Password<input name="password" type="password" required autoComplete="current-password" className="field" /></label>
        <button className="btn">Sign in</button>
        <p className="mt-4 text-sm">New here? <Link href="/register" className="text-primary underline">Create an account</Link></p>
      </form>
    </main>
  )
}
