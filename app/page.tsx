import Link from 'next/link'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Home() {
  const { data: { user } } = await (await supabaseServer()).auth.getUser()
  return (
    <main>
      <section className="bg-gradient-to-br from-dark via-primary to-[#3f8556] px-5 py-12 text-white">
        <h1 className="max-w-[16ch] font-head text-4xl font-bold leading-tight">Machinery Within Reach.</h1>
        <p className="mt-3 max-w-md">Find machinery. Discover nearby suppliers. Compare offers. Buy globally.</p>
        <Link href={user ? '/account' : '/register'} className="btn bg-none bg-gold">{user ? 'Your account' : 'Create an account'}</Link>
        <Link href="/catalogue" className="btn ml-2 bg-none bg-white !text-dark">Browse machinery</Link>
      </section>
    </main>
  )
}
