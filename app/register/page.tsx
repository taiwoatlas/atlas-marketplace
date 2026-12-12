import Link from 'next/link'
import { register } from '@/app/actions'

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return (
    <main className="mx-auto max-w-md p-4">
      <form action={register} className="card">
        <h1 className="font-head text-2xl font-bold text-dark">Create your account</h1>
        {error && <p role="alert" className="mt-3 font-semibold text-red-700">{error}</p>}
        <label className="lbl">Full name<input name="name" required autoComplete="name" className="field" /></label>
        <label className="lbl">Email<input name="email" type="email" required autoComplete="email" className="field" /></label>
        <label className="lbl">Password (10 or more characters)<input name="password" type="password" minLength={10} required autoComplete="new-password" className="field" /></label>
        <label className="lbl">I want to<select name="type" className="field"><option value="buyer">Buy machinery</option><option value="seller">Sell machinery</option></select></label>
        <button className="btn">Register</button>
        <p className="mt-4 text-sm">Already registered? <Link href="/login" className="text-primary underline">Sign in</Link></p>
      </form>
    </main>
  )
}
